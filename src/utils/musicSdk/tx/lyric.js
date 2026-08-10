import { httpFetch } from '../../request'
import { b64DecodeUnicode, decodeName } from '../../index'
import getMusicInfo from './musicInfo'

const successCode = 0

const songIdMap = new Map()
const promises = new Map()

/**
 * 获取歌曲 songId（musicu.fcg 接口需要 songId，而不是 songmid）
 */
const getSongId = async({ songId, songmid }) => {
  if (songId) return songId
  if (songIdMap.has(songmid)) return songIdMap.get(songmid)
  if (promises.has(songmid)) return (await promises.get(songmid)).songId
  const promise = getMusicInfo(songmid)
  promises.set(songmid, promise)
  const info = await promise
  songIdMap.set(songmid, info.songId)
  promises.delete(songmid)
  return info.songId
}

const isLrcLike = (str) => /\[(\d{1,3}):(\d{1,3})(?:[.:](\d{1,3}))?\]/.test(str)

/**
 * 兼容解码：歌词字段可能是 base64 编码，也可能是明文
 */
const parseLyricField = (str) => {
  if (!str) return ''
  // 去除可能存在的 LyricContent="..." XML 包装
  const cleanStr = str.includes('LyricContent="')
    ? str.replace(/^[\S\s]*?LyricContent="/, '').replace(/"\/>[\S\s]*?$/, '')
    : str
  if (!cleanStr) return ''
  if (isLrcLike(cleanStr)) return decodeName(cleanStr)
  try {
    const decoded = b64DecodeUnicode(cleanStr)
    return isLrcLike(decoded) ? decodeName(decoded) : decodeName(cleanStr)
  } catch {
    return decodeName(cleanStr)
  }
}

export default {
  successCode,
  getLyric(mInfo, retryNum = 0) {
    if (retryNum > 3) return Promise.reject(new Error('Get lyric failed'))

    return {
      cancelHttp() {

      },
      promise: getSongId(mInfo).then(songId => {
        const requestObj = httpFetch('https://u.y.qq.com/cgi-bin/musicu.fcg', {
          method: 'post',
          headers: {
            referer: 'https://y.qq.com',
            'user-agent': 'Mozilla/5.0 (Windows NT 10.0; WOW64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/86.0.4240.198 Safari/537.36',
          },
          body: {
            comm: {
              ct: '19',
              cv: '1859',
              uin: '0',
            },
            req: {
              method: 'GetPlayLyricInfo',
              module: 'music.musichallSong.PlayLyricInfo',
              param: {
                format: 'json',
                crypt: 1,
                ct: 19,
                cv: 1873,
                interval: 0,
                lrc_t: 0,
                qrc: 0,
                qrc_t: 0,
                roma: 1,
                roma_t: 0,
                songID: songId,
                trans: 1,
                trans_t: 0,
                type: -1,
              },
            },
          },
        })
        return requestObj.promise.then(({ body }) => {
          if (body.code != this.successCode || body.req.code != this.successCode) return this.getLyric(mInfo, ++retryNum)
          const data = body.req.data
          return {
            lyric: parseLyricField(data.lyric),
            tlyric: parseLyricField(data.trans),
            rlyric: parseLyricField(data.roma),
          }
        })
      }),
    }
  },
}
