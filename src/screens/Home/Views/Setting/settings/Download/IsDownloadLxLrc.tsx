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
  const isDownloadLxLrc = useSettingValue('download.isDownloadLxLrc')
  const setIsDownloadLxLrc = (isDownloadLxLrc: boolean) => {
    updateSetting({ 'download.isDownloadLxLrc': isDownloadLxLrc })
  }

  return (
    <View style={styles.content}>
      <CheckBoxItem check={isDownloadLxLrc} label={t('setting__download_lxlyric')} onChange={setIsDownloadLxLrc} disabled={!isDownloadLrc} />
    </View>
  )
})

const styles = createStyle({
  content: {
    marginTop: 5,
  },
})
