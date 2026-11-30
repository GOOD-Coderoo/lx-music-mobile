import { filterFileName, sizeToBytes } from '@/utils/common'
import { formatMusicName } from '@/utils/tools'
import { appExternalDirectoryPath } from '@/utils/fs'
import settingState from '@/store/setting/state'
import listState from '@/store/list/state'

// 音质列表（与桌面版 @common/constants QUALITYS 一致，按质量从高到低排序）
export const QUALITYS = ['flac24bit', 'flac', 'wav', 'ape', '320k', '192k', '128k'] as const

export const getExt = (type: LX.Quality): LX.Download.FileExt => {
  switch (type) {
    case 'ape':
      return 'ape'
    case 'flac':
    case 'flac24bit':
      return 'flac'
    case 'wav':
      return 'wav'
    case '128k':
    case '192k':
    case '320k':
    default:
      return 'mp3'
  }
}

/**
 * 获取歌曲实际可下载的音质（目标音质不可用时向下降级）
 */
export const getMusicType = (musicInfo: LX.Music.MusicInfoOnline, type: LX.Quality, qualityList: LX.QualityList): LX.Quality => {
  let list = qualityList[musicInfo.source]
  if (!list) return '128k'
  if (!list.includes(type)) type = list[list.length - 1]
  const rangeType = QUALITYS.slice(QUALITYS.indexOf(type as typeof QUALITYS[number]))
  for (const type of rangeType) {
    if (musicInfo.meta._qualitys[type]) return type
  }
  return '128k'
}

/**
 * 限制文件名长度（按字符数粗略限制，避免超出文件系统限制）
 */
const clipFileName = (name: string, maxLength: number = 120) => {
  return name.length > maxLength ? name.substring(0, maxLength) : name
}

/**
 * 创建下载任务信息（对应桌面版 renderer/worker/download/utils.ts 的 createDownloadInfo）
 */
export const createDownloadInfo = (musicInfo: LX.Music.MusicInfoOnline, type: LX.Quality, fileName: string, qualityList: LX.QualityList, listId?: string): LX.Download.ListItem => {
  type = getMusicType(musicInfo, type, qualityList)
  const ext = getExt(type)
  const key = `${musicInfo.id}_${type}_${ext}`
  const downloadInfo: LX.Download.ListItem = {
    id: key,
    isComplate: false,
    status: 'waiting',
    statusText: global.i18n.t('download___status_waiting'),
    downloaded: 0,
    total: 0,
    progress: 0,
    speed: '',
    metadata: {
      musicInfo,
      url: null,
      quality: type,
      ext,
      filePath: '',
      listId,
      fileName: filterFileName(clipFileName(`${formatMusicName(fileName, musicInfo.name, musicInfo.singer)}.${ext}`)),
    },
  }
  return downloadInfo
}

/**
 * 获取默认下载目录（应用专属外部目录，Android 分区存储下仍可写）
 * 桌面版用公共目录，移动版必须用应用专属目录以避开 Scoped Storage 限制
 */
export const getDefaultSavePath = () => `${appExternalDirectoryPath}/Download/lx-music`

/**
 * 获取任务对应音质的预期文件字节数，用于判断已存在文件是否完整
 * 各音源 size 格式不统一（如 '3.56 MiB' 与 '3.56M'），由 sizeToBytes 统一解析
 * @returns 预期字节数，无法获取时返回 null（调用方退回旧的阈值判断）
 */
export const getExpectFileSize = (downloadInfo: LX.Download.ListItem): number | null => {
  const { musicInfo, quality } = downloadInfo.metadata
  return sizeToBytes(musicInfo.meta._qualitys[quality]?.size)
}

/**
 * 构建下载保存目录（对应桌面版 store/download/utils.ts 的 buildSavePath）
 */
export const buildSavePath = (downloadInfo: LX.Download.ListItem): string => {
  let savePath = settingState.setting['download.savePath'] || getDefaultSavePath()
  if (settingState.setting['download.isSavePathGroupByListName']) {
    let dirName: string | undefined
    const listId = downloadInfo.metadata.listId
    switch (listId) {
      case listState.defaultList.id:
        dirName = listState.defaultList.name
        break
      case listState.loveList.id:
        dirName = listState.loveList.name
        break
      default:
        dirName = listState.userList.find(list => list.id === listId)?.name
        break
    }
    if (dirName) dirName = filterFileName(dirName)
    savePath = `${savePath}/${clipFileName(dirName ?? listState.defaultList.name, 60)}`
  }
  return savePath
}
