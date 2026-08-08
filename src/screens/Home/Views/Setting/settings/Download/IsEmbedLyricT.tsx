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
  const isEmbedLyricT = useSettingValue('download.isEmbedLyricT')
  const setIsEmbedLyricT = (isEmbedLyricT: boolean) => {
    updateSetting({ 'download.isEmbedLyricT': isEmbedLyricT })
  }

  return (
    <View style={styles.content}>
      <CheckBoxItem check={isEmbedLyricT} label={t('setting__download_embed_tlyric')} onChange={setIsEmbedLyricT} disabled={!isEmbedLyric} />
    </View>
  )
})

const styles = createStyle({
  content: {
    marginTop: 5,
  },
})
