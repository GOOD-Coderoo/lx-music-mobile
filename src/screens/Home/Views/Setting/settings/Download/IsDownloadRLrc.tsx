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
  const isDownloadRLrc = useSettingValue('download.isDownloadRLrc')
  const setIsDownloadRLrc = (isDownloadRLrc: boolean) => {
    updateSetting({ 'download.isDownloadRLrc': isDownloadRLrc })
  }

  return (
    <View style={styles.content}>
      <CheckBoxItem check={isDownloadRLrc} label={t('setting__download_rlyric')} onChange={setIsDownloadRLrc} disabled={!isDownloadLrc} />
    </View>
  )
})

const styles = createStyle({
  content: {
    marginTop: 5,
  },
})
