import { forwardRef, useImperativeHandle, useRef, useState, useCallback } from 'react'
import { View } from 'react-native'
import Dialog, { type DialogType } from '@/components/common/Dialog'
import CheckBox from '@/components/common/CheckBox'
import Button from '@/components/common/Button'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import { createStyle } from '@/utils/tools'

export interface RemoveConfirmInfo {
  // 任务名称（歌曲名），用于提示文案
  musicName: string
}

export interface RemoveConfirmModalType {
  show: (info: RemoveConfirmInfo) => void
}

export interface RemoveConfirmModalProps {
  onConfirm: (removeFile: boolean) => void
}

export default forwardRef<RemoveConfirmModalType, RemoveConfirmModalProps>(({ onConfirm }, ref) => {
  const t = useI18n()
  const theme = useTheme()
  const dialogRef = useRef<DialogType>(null)
  const [info, setInfo] = useState<RemoveConfirmInfo | null>(null)
  const [removeFile, setRemoveFile] = useState(false)

  useImperativeHandle(ref, () => ({
    show(showInfo) {
      setInfo(showInfo)
      // 每次打开都重置勾选状态，默认不删除文件
      setRemoveFile(false)
      requestAnimationFrame(() => {
        dialogRef.current?.setVisible(true)
      })
    },
  }))

  const handleCancel = useCallback(() => {
    dialogRef.current?.setVisible(false)
  }, [])

  const handleConfirm = useCallback(() => {
    dialogRef.current?.setVisible(false)
    onConfirm(removeFile)
  }, [onConfirm, removeFile])

  const handleHide = useCallback(() => {
    setInfo(null)
  }, [])

  return (
    <Dialog ref={dialogRef} title={t('download__remove_title')} onHide={handleHide}>
      <View style={styles.content}>
        <Text size={14} color={theme['c-700']} style={styles.message}>
          {t('download__remove_finished_tip')}
        </Text>
        {info?.musicName
          ? <Text size={13} color={theme['c-500']} style={styles.name} numberOfLines={2}>{info.musicName}</Text>
          : null
        }
        <View style={styles.checkBoxWrap}>
          <CheckBox
            check={removeFile}
            label={t('download__remove_file')}
            onChange={setRemoveFile}
          />
        </View>
        <View style={styles.footer}>
          <Button style={{ ...styles.btn, backgroundColor: theme['c-button-background'] }} onPress={handleCancel}>
            <Text size={14} color={theme['c-button-font']}>{t('dialog_cancel')}</Text>
          </Button>
          <Button style={{ ...styles.btn, backgroundColor: theme['c-button-background-selected'] }} onPress={handleConfirm}>
            <Text size={14} color={theme['c-button-font']}>{t('dialog_confirm')}</Text>
          </Button>
        </View>
      </View>
    </Dialog>
  )
})

const styles = createStyle({
  content: {
    paddingHorizontal: 15,
    paddingTop: 12,
    paddingBottom: 10,
    minWidth: 260,
  },
  message: {
    lineHeight: 20,
  },
  name: {
    marginTop: 6,
  },
  checkBoxWrap: {
    marginTop: 12,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 16,
  },
  btn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 4,
    marginLeft: 10,
  },
})
