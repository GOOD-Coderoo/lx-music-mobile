import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import { View } from 'react-native'
import Dialog, { type DialogType } from '@/components/common/Dialog'
import Button from '@/components/common/Button'
import Text from '@/components/common/Text'
import { createStyle } from '@/utils/tools'
import { useI18n } from '@/lang'
import { createDownloadTasks } from '@/core/download'

export interface SelectInfo {
  musicInfo: LX.Music.MusicInfoOnline | null
  selectedList: LX.Music.MusicInfoOnline[]
  listId?: string
}
const initSelectInfo: SelectInfo = {
  musicInfo: null,
  selectedList: [],
}

export interface DownloadModalProps {
  onDownloaded?: () => void
}
export interface DownloadModalType {
  show: (info: SelectInfo) => void
}

// 多选下载时的音质选项（与桌面版 DownloadMultipleModal 一致）
const MULTIPLE_QUALITYS: LX.Quality[] = ['128k', '320k', 'flac', 'flac24bit']

export default forwardRef<DownloadModalType, DownloadModalProps>(({ onDownloaded }, ref) => {
  const t = useI18n()
  const dialogRef = useRef<DialogType>(null)
  const [selectInfo, setSelectInfo] = useState<SelectInfo>(initSelectInfo)

  useImperativeHandle(ref, () => ({
    show(info) {
      setSelectInfo(info)
      requestAnimationFrame(() => {
        dialogRef.current?.setVisible(true)
      })
    },
  }))

  const handleHide = () => {
    requestAnimationFrame(() => {
      setSelectInfo(initSelectInfo)
    })
  }

  const getTypeName = (quality: LX.Quality) => {
    switch (quality) {
      case 'flac24bit':
        return t('download__lossless') + ' FLAC Hires'
      case 'flac':
      case 'ape':
      case 'wav':
        return t('download__lossless') + ' ' + quality.toUpperCase()
      case '320k':
        return t('download__high_quality') + ' ' + quality.toUpperCase()
      case '192k':
      case '128k':
      default:
        return t('download__normal') + ' ' + quality.toUpperCase()
    }
  }

  const handleSelect = (quality: LX.Quality) => {
    dialogRef.current?.setVisible(false)
    const list = selectInfo.selectedList.length
      ? selectInfo.selectedList.filter(item => item.source != 'local')
      : selectInfo.musicInfo ? [selectInfo.musicInfo] : []
    if (!list.length) return
    createDownloadTasks(list, quality, selectInfo.listId)
    onDownloaded?.()
  }

  const isMultiple = selectInfo.selectedList.length > 0
  const singleQualitys = selectInfo.musicInfo && !isMultiple
    ? selectInfo.musicInfo.meta.qualitys.filter(q => (global.lx.qualityList[selectInfo.musicInfo!.source] ?? []).includes(q.type))
    : []

  return (
    <Dialog ref={dialogRef} onHide={handleHide}>
      <View style={styles.main}>
        {
          isMultiple
            ? <Text style={styles.title} size={14}>{t('download__multiple_tip', { len: selectInfo.selectedList.length })}{'\n'}{t('download__multiple_tip2')}</Text>
            : selectInfo.musicInfo
              ? <Text style={styles.title} size={14}>{selectInfo.musicInfo.name}{'\n'}{selectInfo.musicInfo.singer}</Text>
              : null
        }
        {
          isMultiple
            ? MULTIPLE_QUALITYS.map(quality => (
                <Button key={quality} style={styles.btn} onPress={() => { handleSelect(quality) }}>
                  <Text size={14}>{getTypeName(quality)}</Text>
                </Button>
              ))
            : singleQualitys.map(quality => (
                <Button key={quality.type} style={styles.btn} onPress={() => { handleSelect(quality.type) }}>
                  <Text size={14}>{getTypeName(quality.type)}{quality.size ? ` - ${quality.size.toUpperCase()}` : ''}</Text>
                </Button>
              ))
        }
      </View>
    </Dialog>
  )
})

const styles = createStyle({
  main: {
    padding: 15,
    flexGrow: 0,
    flexShrink: 1,
  },
  title: {
    textAlign: 'center',
    marginBottom: 15,
    lineHeight: 20,
  },
  btn: {
    paddingTop: 10,
    paddingBottom: 10,
    paddingLeft: 15,
    paddingRight: 15,
    marginBottom: 10,
    alignItems: 'center',
  },
})
