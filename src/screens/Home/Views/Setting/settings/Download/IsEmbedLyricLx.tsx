import { memo } from 'react'
import { View } from 'react-native'
import CheckBoxItem from '../../components/CheckBoxItem'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { updateSetting } from '@/core/common'
import { createStyle } from '@/utils/tools'

export default memo(() => {
  const t = useI18n()
  const isEmbedLyric = useSettingValue('download.isEmbedLyric')
  const isEmbedLyricLx = useSettingValue('download.isEmbedLyricLx')
  const setIsEmbedLyricLx = (isEmbedLyricLx: boolean) => {
    updateSetting({ 'download.isEmbedLyricLx': isEmbedLyricLx })
  }

  return (
    <View style={styles.content}>
      <CheckBoxItem check={isEmbedLyricLx} label={t('setting__download_embed_lxlyric')} onChange={setIsEmbedLyricLx} disabled={!isEmbedLyric} />
    </View>
  )
})

const styles = createStyle({
  content: {
    marginTop: 5,
  },
})
