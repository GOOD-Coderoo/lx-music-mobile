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
  const isEmbedLyricR = useSettingValue('download.isEmbedLyricR')
  const setIsEmbedLyricR = (isEmbedLyricR: boolean) => {
    updateSetting({ 'download.isEmbedLyricR': isEmbedLyricR })
  }

  return (
    <View style={styles.content}>
      <CheckBoxItem check={isEmbedLyricR} label={t('setting__download_embed_rlyric')} onChange={setIsEmbedLyricR} disabled={!isEmbedLyric} />
    </View>
  )
})

const styles = createStyle({
  content: {
    marginTop: 5,
  },
})
