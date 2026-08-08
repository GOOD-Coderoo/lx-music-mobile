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
  const isDownloadTLrc = useSettingValue('download.isDownloadTLrc')
  const setIsDownloadTLrc = (isDownloadTLrc: boolean) => {
    updateSetting({ 'download.isDownloadTLrc': isDownloadTLrc })
  }

  return (
    <View style={styles.content}>
      <CheckBoxItem check={isDownloadTLrc} label={t('setting__download_tlyric')} onChange={setIsDownloadTLrc} disabled={!isDownloadLrc} />
    </View>
  )
})

const styles = createStyle({
  content: {
    marginTop: 5,
  },
})
