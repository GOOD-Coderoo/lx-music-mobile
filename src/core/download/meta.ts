import { writeMetadata, writePic, writeLyric } from '@/utils/localMediaMetadata'
import { downloadFile, mkdir, unlink, writeFile } from '@/utils/fs'
import { TEMP_FILE_PATH } from '@/utils/tools'
import { buildLyrics } from '@/utils/lrcTools'
import { getPicUrl, getLyricInfo } from '@/core/music/online'
import settingState from '@/store/setting/state'
import { log } from '@/utils/log'

// 修复 1.1.x版本 酷狗源歌词格式（与桌面版一致）
const fixKgLyric = (lrc: string) => /\[00:\d\d:\d\d.\d+\]/.test(lrc) ? lrc.replace(/(?:\[00:(\d\d:\d\d.\d+\]))/gm, '[$1') : lrc

/**
 * 下载封面图片到缓存目录
 */
const downloadPic = async(url: string): Promise<string> => {
  let ext = url.split('?')[0]
  ext = ext.substring(ext.lastIndexOf('.') + 1)
  if (ext.length > 5) ext = 'jpeg'
  await mkdir(TEMP_FILE_PATH)
  const picPath = `${TEMP_FILE_PATH}/download_pic_${Math.random().toString().substring(5)}.${ext}`
  const result = await downloadFile(url, picPath, {
    connectionTimeout: 10000,
    readTimeout: 10000,
  }).promise
  if (result.statusCode != 200) throw new Error(`pic download failed: ${result.statusCode}`)
  return picPath
}

/**
 * 下载完成后写入歌曲标签（封面、歌词等），对应桌面版的 saveMeta
 * 失败不影响下载结果，仅记录日志
 */
export const writeMeta = async(downloadInfo: LX.Download.ListItem) => {
  const { filePath, ext, musicInfo } = downloadInfo.metadata
  if (ext === 'ape') return
  const isUseOtherSource = settingState.setting['download.isUseOtherSource']

  try {
    await writeMetadata(filePath, {
      name: musicInfo.name,
      singer: musicInfo.singer?.replaceAll('、', ';') ?? '',
      albumName: musicInfo.meta.albumName ?? '',
    })
  } catch (err: any) {
    log.error(`write metadata failed (${filePath}): ${err.message as string}`)
  }

  if (settingState.setting['download.isEmbedPic']) {
    try {
      const picUrl = musicInfo.meta.picUrl || await getPicUrl({ musicInfo, isRefresh: false, allowToggleSource: isUseOtherSource })
      const picPath = await downloadPic(picUrl)
      try {
        await writePic(filePath, picPath)
      } finally {
        void unlink(picPath).catch(() => {})
      }
    } catch (err: any) {
      log.error(`write pic failed (${filePath}): ${err.message as string}`)
    }
  }

  if (settingState.setting['download.isEmbedLyric']) {
    try {
      const lyrics = await getLyricInfo({ musicInfo, isRefresh: false, allowToggleSource: isUseOtherSource })
      if (lyrics.lyric) {
        const lrc = buildLyrics(
          { lyric: fixKgLyric(lyrics.lyric), tlyric: lyrics.tlyric, rlyric: lyrics.rlyric, lxlyric: lyrics.lxlyric },
          settingState.setting['download.isEmbedLyricLx'],
          settingState.setting['download.isEmbedLyricT'],
          settingState.setting['download.isEmbedLyricR'],
        )
        await writeLyric(filePath, lrc)
      }
    } catch (err: any) {
      log.error(`write lyric failed (${filePath}): ${err.message as string}`)
    }
  }
}

/**
 * 保存歌词文件（同名 .lrc），对应桌面版的 downloadLyric
 */
export const saveLrc = async(downloadInfo: LX.Download.ListItem) => {
  if (!settingState.setting['download.isDownloadLrc']) return
  const { filePath, musicInfo } = downloadInfo.metadata
  try {
    const lrcs = await getLyricInfo({
      musicInfo,
      isRefresh: false,
      allowToggleSource: settingState.setting['download.isUseOtherSource'],
    })
    if (!lrcs.lyric) return
    const lrc = buildLyrics(
      { lyric: fixKgLyric(lrcs.lyric), tlyric: lrcs.tlyric, rlyric: lrcs.rlyric, lxlyric: lrcs.lxlyric },
      settingState.setting['download.isDownloadLxLrc'],
      settingState.setting['download.isDownloadTLrc'],
      settingState.setting['download.isDownloadRLrc'],
    )
    const lrcPath = filePath.substring(0, filePath.lastIndexOf('.')) + '.lrc'
    const iconv = (await import('iconv-lite')).default
    const format = settingState.setting['download.lrcFormat']
    const buf = iconv.encode(lrc, format == 'gbk' ? 'gbk' : 'utf8', { addBOM: true })
    await writeFile(lrcPath, Buffer.from(buf).toString('base64'), 'base64')
  } catch (err: any) {
    log.error(`save lrc failed (${filePath}): ${err.message as string}`)
  }
}
