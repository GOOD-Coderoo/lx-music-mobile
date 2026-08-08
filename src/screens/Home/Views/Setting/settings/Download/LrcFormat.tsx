import { memo, useMemo } from 'react'
import { StyleSheet, View } from 'react-native'
import SubTitle from '../../components/SubTitle'
import CheckBox from '@/components/common/CheckBox'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import { updateSetting } from '@/core/common'
import Text from '@/components/common/Text'

type LrcFormat = LX.AppSetting['download.lrcFormat']

const setLrcFormat = (lrcFormat: LrcFormat) => {
  updateSetting({ 'download.lrcFormat': lrcFormat })
}

const useActive = (type: LrcFormat) => {
  const lrcFormat = useSettingValue('download.lrcFormat')
  const isActive = useMemo(() => lrcFormat == type, [lrcFormat, type])
  return isActive
}

const Item = ({ id, name }: {
  id: LrcFormat
  name: string
}) => {
  const isActive = useActive(id)
  return <CheckBox marginBottom={3} check={isActive} label={name} onChange={() => { setLrcFormat(id) }} need />
}

const TextTip = memo(() => {
  const t = useI18n()
  const theme = useTheme()
  return <Text size={11} color={theme['c-500']}>{t('setting__download_lyric_format_tip')}</Text>
})

export default memo(() => {
  const t = useI18n()
  const list = useMemo(() => {
    return [
      {
        id: 'utf8',
        name: t('setting__download_lyric_format_utf8'),
      },
      {
        id: 'gbk',
        name: t('setting__download_lyric_format_gbk'),
      },
    ] as const
  }, [t])

  return (
    <SubTitle title={t('setting__download_lyric_format')}>
      <TextTip />
      <View style={styles.list}>
        {
          list.map(({ id, name }) => <Item name={name} id={id} key={id} />)
        }
      </View>
    </SubTitle>
  )
})

const styles = StyleSheet.create({
  list: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
})
