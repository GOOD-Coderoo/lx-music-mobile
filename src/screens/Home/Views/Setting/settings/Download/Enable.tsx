import { memo } from 'react'
import { View } from 'react-native'
import CheckBoxItem from '../../components/CheckBoxItem'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { updateSetting } from '@/core/common'
import { createStyle } from '@/utils/tools'

export default memo(() => {
  const t = useI18n()
  const enable = useSettingValue('download.enable')
  const setEnable = (enable: boolean) => {
    updateSetting({ 'download.enable': enable })
  }

  return (
    <View style={styles.content}>
      <CheckBoxItem check={enable} label={t('setting__download_enable')} onChange={setEnable} />
    </View>
  )
})

const styles = createStyle({
  content: {
    marginTop: 5,
  },
})
