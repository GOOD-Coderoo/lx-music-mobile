import { memo } from 'react'
import { View } from 'react-native'
import CheckBoxItem from '../../components/CheckBoxItem'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { updateSetting } from '@/core/common'
import { createStyle } from '@/utils/tools'

export default memo(() => {
  const t = useI18n()
  const isEmbedPic = useSettingValue('download.isEmbedPic')
  const setIsEmbedPic = (isEmbedPic: boolean) => {
    updateSetting({ 'download.isEmbedPic': isEmbedPic })
  }

  return (
    <View style={styles.content}>
      <CheckBoxItem check={isEmbedPic} label={t('setting__download_embed_pic')} onChange={setIsEmbedPic} />
    </View>
  )
})

const styles = createStyle({
  content: {
    marginTop: 5,
  },
})
