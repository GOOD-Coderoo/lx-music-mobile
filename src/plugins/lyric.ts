import { useEffect, useState } from 'react'
import Lyric, { type Lines } from 'lrc-file-parser'
// import { getStore, subscribe } from '@/store'
export type Line = Lines[number]
type PlayHook = (line: number, text: string) => void
type SetLyricHook = (lines: Lines) => void

/**
 * 解析歌词文本为 {time, text} 行数组（time 单位为秒）
 */
const parseLrcTimeLines = (lrc: string) => {
  const lines = lrc.split(/\r\n|\n|\r/)
  const result: Array<{ time: number, text: string }> = []
  const timeRxp = /\[(\d{1,3}):(\d{1,3})(?:\.(\d{1,3}))?]/g
  for (const line of lines) {
    const text = line.replace(timeRxp, '').trim()
    if (!text) continue
    const matches = line.match(/\[(\d{1,3}):(\d{1,3})(?:\.(\d{1,3}))?]/g)
    if (!matches) continue
    for (const timeField of matches) {
      const m = /\[(\d{1,3}):(\d{1,3})(?:\.(\d{1,3}))?]/.exec(timeField)
      if (!m) continue
      const [, mm, ss, ms] = m
      const time = Number(mm) * 60 + Number(ss) + (ms ? Number(ms.padEnd(3, '0')) / 1000 : 0)
      result.push({ time, text })
    }
  }
  return result
}

/**
 * 将扩展歌词（翻译/罗马音）按时间合并进主歌词文本。
 * 不依赖解析器的 extendedLyrics 匹配（该匹配对时间标签格式差异如 [00:12.34] vs [00:12.340] 敏感，容易关联失败），
 * 采用数值比较（容差 50ms）并将翻译行以主歌词的时间标签格式插入原文行之后，保证翻译一定显示。
 */
const mergeExtendedLyric = (lyric: string, extendedLyric: string) => {
  const extendedLines = parseLrcTimeLines(extendedLyric)
  if (!extendedLines.length) return lyric
  const lyricLines = lyric.split(/\r\n|\n|\r/)
  const result: string[] = []
  for (const line of lyricLines) {
    result.push(line)
    const text = line.replace(/\[[^\]]*]/g, '').trim()
    if (!text) continue
    const matches = line.match(/\[(\d{1,3}):(\d{1,3})(?:\.(\d{1,3}))?]/g)
    if (!matches) continue
    const times: number[] = []
    for (const timeField of matches) {
      const m = /\[(\d{1,3}):(\d{1,3})(?:\.(\d{1,3}))?]/.exec(timeField)
      if (!m) continue
      const [, mm, ss, ms] = m
      times.push(Number(mm) * 60 + Number(ss) + (ms ? Number(ms.padEnd(3, '0')) / 1000 : 0))
    }
    const firstTimeField = matches[0]
    for (const t of extendedLines) {
      if (times.some(time => Math.abs(time - t.time) < 0.05)) {
        result.push(`${firstTimeField}${t.text}`)
        break
      }
    }
  }
  return result.join('\n')
}

const lrcTools = {
  isInited: false,
  lrc: null as Lyric | null,
  currentLineData: { line: 0, text: '' },
  currentLines: [] as Lines,
  playHooks: [] as PlayHook[],
  setLyricHooks: [] as SetLyricHook[],
  isPlay: false,
  isShowTranslation: false,
  isShowRoma: false,
  lyricText: '',
  translationText: '' as string | null | undefined,
  romaText: '' as string | null | undefined,
  init() {
    if (this.isInited) return
    this.isInited = true
    this.lrc = new Lyric({
      onPlay: this.onPlay.bind(this),
      onSetLyric: this.onSetLyric.bind(this),
      offset: 100, // offset time(ms), default is 150 ms
    })
  },
  onPlay(line: number, text: string) {
    this.currentLineData.line = line
    // console.log(line)
    this.currentLineData.text = text
    for (const hook of this.playHooks) hook(line, text)
  },
  onSetLyric(lines: Lines) {
    this.currentLines = lines
    this.currentLineData.line = 0
    this.currentLineData.text = ''
    for (const hook of this.playHooks) hook(-1, '')
    for (const hook of this.setLyricHooks) hook(lines)
  },
  addPlayHook(hook: PlayHook) {
    this.playHooks.push(hook)
    hook(this.currentLineData.line, this.currentLineData.text)
  },
  removePlayHook(hook: PlayHook) {
    this.playHooks.splice(this.playHooks.indexOf(hook), 1)
  },
  addSetLyricHook(hook: SetLyricHook) {
    this.setLyricHooks.push(hook)
    hook(this.currentLines)
  },
  removeSetLyricHook(hook: SetLyricHook) {
    this.setLyricHooks.splice(this.setLyricHooks.indexOf(hook), 1)
  },
  setLyric() {
    // 翻译/罗马音按时间合并进主歌词文本，保证显示（不再依赖解析器的 extendedLyrics 匹配）
    let lyricText = this.lyricText
    if (this.isShowTranslation && this.translationText) {
      lyricText = mergeExtendedLyric(lyricText, this.translationText)
    }
    if (this.isShowRoma && this.romaText) {
      lyricText = mergeExtendedLyric(lyricText, this.romaText)
    }
    this.lrc!.setLyric(lyricText)
  },
}


export const init = async() => {
  lrcTools.init()
}

export const setLyric = (lyric: string, translation?: string, romalrc?: string) => {
  lrcTools.isPlay = false
  lrcTools.lyricText = lyric
  lrcTools.translationText = translation
  lrcTools.romaText = romalrc
  lrcTools.setLyric()
}
export const setPlaybackRate = (playbackRate: number) => {
  lrcTools.lrc!.setPlaybackRate(playbackRate)
}
export const toggleTranslation = (isShow: boolean) => {
  lrcTools.isShowTranslation = isShow
  if (!lrcTools.lyricText) return
  lrcTools.setLyric()
}
export const toggleRoma = (isShow: boolean) => {
  lrcTools.isShowRoma = isShow
  if (!lrcTools.lyricText) return
  lrcTools.setLyric()
}
export const play = (time: number) => {
  // console.log(time)
  lrcTools.isPlay = true
  lrcTools.lrc!.play(time)
}
export const pause = () => {
  // console.log('pause')
  lrcTools.isPlay = false
  lrcTools.lrc!.pause()
}

// on lyric play hook
export const useLrcPlay = (autoUpdate = true) => {
  const [lrcInfo, setLrcInfo] = useState(lrcTools.currentLineData)
  useEffect(() => {
    if (!autoUpdate) return
    const setLrcCallback: SetLyricHook = () => {
      setLrcInfo({ line: 0, text: '' })
    }
    const playCallback: PlayHook = (line, text) => {
      setLrcInfo({ line, text })
    }
    lrcTools.addSetLyricHook(setLrcCallback)
    lrcTools.addPlayHook(playCallback)
    setLrcInfo(lrcTools.currentLineData)
    return () => {
      lrcTools.removeSetLyricHook(setLrcCallback)
      lrcTools.removePlayHook(playCallback)
    }
  }, [autoUpdate])

  return lrcInfo
}

// on lyric set hook
export const useLrcSet = () => {
  const [lines, setLines] = useState<Lines>(lrcTools.currentLines)
  useEffect(() => {
    const callback = (lines: Lines) => {
      setLines(lines)
    }
    lrcTools.addSetLyricHook(callback)
    return () => { lrcTools.removeSetLyricHook(callback) }
  }, [])

  return lines
}

