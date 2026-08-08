import { memo } from 'react'
import { View } from 'react-native'
import CheckBoxItem from '../../components/CheckBoxItem'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { updateSetting } from '@/core/common'
import { createStyle } from '@/utils/tools'

export default memo(() => {
  const t = useI18n()
  const skipExistFile = useSettingValue('download.skipExistFile')
  const setSkipExistFile = (skipExistFile: boolean) => {
    updateSetting({ 'download.skipExistFile': skipExistFile })
  }

  return (
    <View style={styles.content}>
      <CheckBoxItem check={skipExistFile} label={t('setting__download_skip_exist_file')} onChange={setSkipExistFile} />
    </View>
  )
})

const styles = createStyle({
  content: {
    marginTop: 5,
  },
})
