import { memo } from 'react'
import { View } from 'react-native'
import SubTitle from '../../components/SubTitle'
import CheckBoxItem from '../../components/CheckBoxItem'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { updateSetting } from '@/core/common'
import { createStyle } from '@/utils/tools'

export default memo(() => {
  const t = useI18n()
  const isUseOtherSource = useSettingValue('download.isUseOtherSource')
  const setIsUseOtherSource = (isUseOtherSource: boolean) => {
    updateSetting({ 'download.isUseOtherSource': isUseOtherSource })
  }

  return (
    <SubTitle title={t('setting__download_use_other_source')}>
      <View style={styles.content}>
        <CheckBoxItem check={isUseOtherSource} label={t('setting__download_use_other_source')} helpDesc={t('setting__download_use_other_source_tip')} onChange={setIsUseOtherSource} />
      </View>
    </SubTitle>
  )
})

const styles = createStyle({
  content: {
    marginTop: 5,
  },
})
