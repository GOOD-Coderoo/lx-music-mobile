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
  const setIsEmbedLyric = (isEmbedLyric: boolean) => {
    updateSetting({ 'download.isEmbedLyric': isEmbedLyric })
  }

  return (
    <View style={styles.content}>
      <CheckBoxItem check={isEmbedLyric} label={t('setting__download_embed_lyric')} onChange={setIsEmbedLyric} />
    </View>
  )
})

const styles = createStyle({
  content: {
    marginTop: 5,
  },
})
