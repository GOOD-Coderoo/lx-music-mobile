import { downloadFile, stopDownload, mkdir, unlink, stat } from '@/utils/fs'
import { sizeFormate } from '@/utils/common'
import { log } from '@/utils/log'

export interface Options {
  url: string
  /** 完整的目标文件路径（含文件名） */
  filePath: string
  onCompleted?: () => void
  onError?: (error: Error) => void
  /** 响应状态码非 200 */
  onFail?: (statusCode?: number) => void
  onStart?: () => void
  onProgress?: (progress: LX.Download.ProgressInfo) => void
  onStop?: () => void
}

export interface Downloader {
  start: () => Promise<void>
  stop: () => void
  refreshUrl: (url: string) => void
  updateSavePath: (filePath: string) => void
}

/**
 * 基于 react-native-fs 的下载器（对应桌面版 common/utils/download/Downloader.ts）
 * 事件接口与桌面版保持一致，差异：移动端不支持断点续传，暂停即取消，重新开始时从头下载
 */
export const createDownload = ({
  url,
  filePath,
  onCompleted = () => {},
  onError = () => {},
  onFail = () => {},
  onStart = () => {},
  onProgress = () => {},
  onStop = () => {},
}: Options): Downloader => {
  let currentUrl = url
  let currentFilePath = filePath
  let jobId: number | null = null
  let stopped = false
  let running = false
  // begin 回调中已判定失败（非 200）时记录状态码，避免 promise 结束路径重复回调 onFail/onStop
  let failStatus: number | null = null

  let total = 0
  let lastBytes = 0
  let lastTime = 0

  const handleProgress = (bytesWritten: number, contentLength: number) => {
    const now = Date.now()
    // 与 progressInterval 配合，约 500ms 计算一次速度
    const elapsed = now - lastTime
    const speed = elapsed > 0 ? (bytesWritten - lastBytes) / (elapsed / 1000) : 0
    lastBytes = bytesWritten
    lastTime = now
    onProgress({
      total: contentLength,
      downloaded: bytesWritten,
      progress: contentLength ? Math.min(99.99, parseFloat(((bytesWritten / contentLength) * 100).toFixed(2))) : 0,
      speed: sizeFormate(speed > 0 ? speed : 0),
    })
  }

  const start = async() => {
    if (running) return
    stopped = false
    running = true
    failStatus = null
    total = 0
    lastBytes = 0
    lastTime = Date.now()

    const task = downloadFile(currentUrl, currentFilePath, {
      connectionTimeout: 15000,
      readTimeout: 30000,
      progressInterval: 500,
      begin(res) {
        if (res.statusCode != 200) {
          running = false
          failStatus = res.statusCode
          // 状态码异常时停止底层下载，避免继续拉取数据浪费流量
          if (jobId != null) {
            try {
              stopDownload(jobId)
            } catch (err: any) {
              log.warn(`stop download on fail failed: ${err.message as string}`)
            }
          }
          onFail(res.statusCode)
          return
        }
        total = res.contentLength
        onStart()
      },
      progress(res) {
        if (stopped) return
        handleProgress(res.bytesWritten, res.contentLength)
      },
    })
    jobId = task.jobId

    try {
      const res = await task.promise
      running = false
      jobId = null
      if (stopped) {
        onStop()
        return
      }
      if (res.statusCode == 200 && res.bytesWritten > 0) {
        onProgress({ total: res.bytesWritten, downloaded: res.bytesWritten, progress: 100, speed: '' })
        onCompleted()
      } else if (failStatus == null) {
        onFail(res.statusCode)
      }
    } catch (err: any) {
      running = false
      jobId = null
      if (stopped || err.message == 'Download has been aborted') {
        if (failStatus == null) onStop()
        return
      }
      onError(err instanceof Error ? err : new Error(String(err.message ?? err)))
    }
  }

  const stop = () => {
    stopped = true
    if (jobId != null) {
      try {
        stopDownload(jobId)
      } catch (err: any) {
        log.warn(`stop download failed: ${err.message as string}`)
      }
    }
  }

  return {
    start,
    stop,
    refreshUrl(newUrl: string) {
      currentUrl = newUrl
    },
    updateSavePath(newFilePath: string) {
      currentFilePath = newFilePath
    },
  }
}

/**
 * 逐级创建目录（react-native-file-system 的 mkdir 可能只创建最后一级）
 */
const mkdirRecursive = async(path: string) => {
  // content:// 等特殊 URI 直接尝试单次创建
  if (path.includes('://')) {
    await mkdir(path).catch(() => {})
    return
  }
  const isAbsolute = path.startsWith('/')
  const dirs = path.split('/').filter(Boolean)
  let cur = isAbsolute ? '/' : ''
  for (const dir of dirs) {
    cur = cur == '/' ? `/${dir}` : `${cur}/${dir}`
    try {
      await mkdir(cur)
    } catch (err: any) {
      // 目录已存在时忽略，其它错误抛出
      const exists = await stat(cur).catch(() => null)
      if (!exists) throw err
    }
  }
}

/**
 * 下载前的路径预检（对应桌面版 createTask 的目录与同名校验）
 * @param filePath 目标文件完整路径
 * @param savePath 保存目录
 * @param skipExistFile 存在完整同名文件时是否跳过下载
 * @param expectSize 该音质歌曲的预期字节数，用于判断已有文件是否完整；无法获取时传 null
 * @returns null 表示通过，否则返回错误信息 i18n key
 */
export const checkDownloadPath = async(
  filePath: string,
  savePath: string,
  skipExistFile: boolean,
  expectSize: number | null = null,
): Promise<'download_status_error_check_path' | 'download_status_error_check_path_exist' | null> => {
  try {
    await mkdirRecursive(savePath)
  } catch (err: any) {
    log.error(`create download dir failed: ${err.message as string}`)
    return 'download_status_error_check_path'
  }
  try {
    const stats = await stat(filePath).catch(() => null)
    if (stats) {
      const existSize = Number(stats.size)
      // 有预期大小时按大小比对判断是否为完整文件；否则退回旧的 100 字节阈值
      const isComplete = expectSize
        ? existSize >= expectSize * 0.95
        : existSize > 100
      if (isComplete) {
        // 已存在完整文件：按设置决定跳过或覆盖
        if (skipExistFile) return 'download_status_error_check_path_exist'
        await unlink(filePath)
      } else if (existSize > 0) {
        // 存在残缺文件（上次中断残留），直接删除后重新下载
        log.info(`remove incomplete file (${existSize}/${expectSize ?? '?'} bytes): ${filePath}`)
        await unlink(filePath).catch(() => {})
      }
    }
  } catch (err: any) {
    log.error(`check download file failed: ${err.message as string}`)
    return 'download_status_error_check_path'
  }
  return null
}
