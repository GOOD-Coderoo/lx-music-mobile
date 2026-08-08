import { memo } from 'react'
import { View } from 'react-native'
import CheckBoxItem from '../../components/CheckBoxItem'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { updateSetting } from '@/core/common'
import { createStyle } from '@/utils/tools'

export default memo(() => {
  const t = useI18n()
  const isSavePathGroupByListName = useSettingValue('download.isSavePathGroupByListName')
  const setIsSavePathGroupByListName = (isSavePathGroupByListName: boolean) => {
    updateSetting({ 'download.isSavePathGroupByListName': isSavePathGroupByListName })
  }

  return (
    <View style={styles.content}>
      <CheckBoxItem check={isSavePathGroupByListName} label={t('setting_download_save_group_list_name')} onChange={setIsSavePathGroupByListName} />
    </View>
  )
})

const styles = createStyle({
  content: {
    marginTop: 5,
  },
})
