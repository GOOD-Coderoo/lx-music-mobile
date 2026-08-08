import { memo } from 'react'
import { View } from 'react-native'
import CheckBoxItem from '../../components/CheckBoxItem'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { updateSetting } from '@/core/common'
import { createStyle } from '@/utils/tools'

export default memo(() => {
  const t = useI18n()
  const isDownloadLrc = useSettingValue('download.isDownloadLrc')
  const setIsDownloadLrc = (isDownloadLrc: boolean) => {
    updateSetting({ 'download.isDownloadLrc': isDownloadLrc })
  }

  return (
    <View style={styles.content}>
      <CheckBoxItem check={isDownloadLrc} label={t('setting__download_lyric_title')} onChange={setIsDownloadLrc} />
    </View>
  )
})

const styles = createStyle({
  content: {
    marginTop: 5,
  },
})
