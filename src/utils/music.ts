import { existsFile } from './fs'


export const getLocalFilePath = async(musicInfo: LX.Music.MusicInfoLocal): Promise<string> => {
  if (await existsFile(musicInfo.meta.filePath)) return musicInfo.meta.filePath
  // 直接从应用外 intent 调用打开的文件，ogg等类型无法判断文件是否存在，但这类文件路径为纯数字
  return /\/\d+$/.test(musicInfo.meta.filePath) ? musicInfo.meta.filePath : ''
}

/**
 * 检查下载任务对应的文件是否存在
 */
export const checkDownloadFileAvailable = async(musicInfo: LX.Download.ListItem, savePath: string): Promise<boolean> => {
  return (await getDownloadFilePath(musicInfo, savePath)) != ''
}

/**
 * 获取已下载完成的音乐文件路径（对应桌面版 renderer/utils/music.ts 的 getDownloadFilePath）
 */
export const getDownloadFilePath = async(musicInfo: LX.Download.ListItem, savePath: string): Promise<string> => {
  if (musicInfo.isComplate && !/\.ape$/.test(musicInfo.metadata.fileName)) {
    if (await existsFile(musicInfo.metadata.filePath)) return musicInfo.metadata.filePath
    const path = `${savePath}/${musicInfo.metadata.fileName}`
    if (await existsFile(path)) return path
  }
  return ''
}

/**
 * 获取音乐文件路径（本地歌曲或已下载歌曲）
 */
export const getMusicFilePath = async(musicInfo: LX.Music.MusicInfo | LX.Download.ListItem, savePath: string): Promise<string> => {
  if ('progress' in musicInfo) {
    return getDownloadFilePath(musicInfo, savePath)
  } else if (musicInfo.source == 'local') {
    return getLocalFilePath(musicInfo)
  }
  return ''
}
