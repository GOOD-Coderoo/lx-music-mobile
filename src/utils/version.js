import { httpGet } from '@/utils/request'
import { downloadFile, stopDownload, temporaryDirectoryPath } from '@/utils/fs'
import { getSupportedAbis, installApk } from '@/utils/nativeModules/utils'
import {
  APP_PROVIDER_NAME,
  UPDATE_REPO_BRANCH,
  UPDATE_REPO_NAME,
  UPDATE_REPO_OWNER,
} from '@/config/constant'

// 应用内更新统一指向本 fork：版本信息读取 fork 仓库的 publish/version.json，
// 安装包从 fork 的 Release 下载。
// 注意：不要把上游 lyswhut/lx-music-mobile 的源混进来，上游的同版本号 APK 使用不同签名，
// 下载后会因签名不一致而无法覆盖安装。
const versionFilePath = 'publish/version.json'

const abis = [
  'arm64-v8a',
  'armeabi-v7a',
  'x86_64',
  'x86',
  'universal',
]

// 按顺序尝试，前一个失败则回退到下一个。
// - raw / GitHub Releases API：fork 自己的数据，发布后立即可见，没有分支缓存。
// - npm / npmmirror 的 lx-music-mobile-version-info：上游随 Release 发布的版本信息，
//   本 fork 的版本号与上游保持一致，这里只用来取版本号（npmmirror 在国内可直连）。
//   安装包仍然只从本 fork 的 Release 下载，不会下载上游 APK，因此不存在签名不一致。
// - jsDelivr 的 @branch 引用最多会有约 12 小时缓存，放在最后并附加时间戳尽量避开旧缓存。
const address = [
  [`https://raw.githubusercontent.com/${UPDATE_REPO_OWNER}/${UPDATE_REPO_NAME}/${UPDATE_REPO_BRANCH}/${versionFilePath}`, 'direct'],
  [`https://api.github.com/repos/${UPDATE_REPO_OWNER}/${UPDATE_REPO_NAME}/releases/latest`, 'github'],
  ['https://registry.npmjs.org/lx-music-mobile-version-info/latest', 'npm'],
  ['https://registry.npmmirror.com/lx-music-mobile-version-info/latest', 'npm'],
  [`https://cdn.jsdelivr.net/gh/${UPDATE_REPO_OWNER}/${UPDATE_REPO_NAME}@${UPDATE_REPO_BRANCH}/${versionFilePath}`, 'direct', true],
  [`https://fastly.jsdelivr.net/gh/${UPDATE_REPO_OWNER}/${UPDATE_REPO_NAME}@${UPDATE_REPO_BRANCH}/${versionFilePath}`, 'direct', true],
  [`https://gcore.jsdelivr.net/gh/${UPDATE_REPO_OWNER}/${UPDATE_REPO_NAME}@${UPDATE_REPO_BRANCH}/${versionFilePath}`, 'direct', true],
]


// 超时与重试次数：源变多后缩短单源等待，避免手机在某个被墙域名上卡太久
const request = async(url, retryNum = 0) => {
  return new Promise((resolve, reject) => {
    httpGet(url, {
      timeout: 6000,
    }, (err, resp, body) => {
      if (err || resp.statusCode != 200) {
        ++retryNum >= 2
          ? reject(err || new Error(resp.statusMessage || resp.statusCode))
          : request(url, retryNum).then(resolve).catch(reject)
      } else resolve(body)
    })
  })
}

const getDirectInfo = async(url) => {
  return request(url).then(info => {
    if (info.version == null) throw new Error('failed')
    return info
  })
}

const getNpmPkgInfo = async(url) => {
  return request(url).then(json => {
    if (!json.versionInfo) throw new Error('failed')
    const info = JSON.parse(json.versionInfo)
    if (info.version == null) throw new Error('failed')
    return info
  })
}

const getGithubReleaseInfo = async(url) => {
  return request(url).then(release => {
    if (typeof release.tag_name !== 'string') throw new Error('failed')
    const version = release.tag_name.replace(/^v/i, '')
    if (!version) throw new Error('failed')
    return {
      version,
      desc: typeof release.body === 'string' ? release.body : '',
      history: [],
    }
  })
}

export const getVersionInfo = async(index = 0) => {
  const [baseUrl, source, cacheBust] = address[index]
  const url = cacheBust ? `${baseUrl}?t=${Date.now()}` : baseUrl
  let promise
  switch (source) {
    case 'direct':
      promise = getDirectInfo(url)
      break
    case 'npm':
      promise = getNpmPkgInfo(url)
      break
    case 'github':
      promise = getGithubReleaseInfo(url)
      break
  }

  return promise.catch(async(err) => {
    index++
    if (index >= address.length) throw err
    return getVersionInfo(index)
  })
}

const getTargetAbi = async() => {
  const supportedAbis = await getSupportedAbis()
  for (const abi of abis) {
    if (supportedAbis.includes(abi)) return abi
  }
  return abis[abis.length - 1]
}
let downloadJobId = null
const noop = (total, download) => {}
let apkSavePath

export const getDownloadUrl = (version, abi) => {
  return `https://github.com/${UPDATE_REPO_OWNER}/${UPDATE_REPO_NAME}/releases/download/v${version}/${UPDATE_REPO_NAME}-v${version}-${abi}.apk`
}

export const downloadNewVersion = async(version, onDownload = noop) => {
  const abi = await getTargetAbi()
  const url = getDownloadUrl(version, abi)
  let savePath = temporaryDirectoryPath + '/lx-music-mobile.apk'

  if (downloadJobId) stopDownload(downloadJobId)

  const { jobId, promise } = downloadFile(url, savePath, {
    progressInterval: 500,
    connectionTimeout: 20000,
    readTimeout: 30000,
    begin({ statusCode, contentLength }) {
      onDownload(contentLength, 0)
      // switch (statusCode) {
      //   case 200:
      //   case 206:
      //     break
      //   default:
      //     onDownload(null, contentLength, 0)
      //     break
      // }
    },
    progress({ contentLength, bytesWritten }) {
      onDownload(contentLength, bytesWritten)
    },
  })
  downloadJobId = jobId
  return promise.then(() => {
    apkSavePath = savePath
    return updateApp()
  })
}

export const updateApp = async() => {
  if (!apkSavePath) throw new Error('apk Save Path is null')
  await installApk(apkSavePath, APP_PROVIDER_NAME)
}
