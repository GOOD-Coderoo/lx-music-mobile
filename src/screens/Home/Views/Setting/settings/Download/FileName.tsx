import { memo, useMemo } from 'react'
import { StyleSheet, View } from 'react-native'
import SubTitle from '../../components/SubTitle'
import CheckBox from '@/components/common/CheckBox'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { updateSetting } from '@/core/common'

type FileName = LX.AppSetting['download.fileName']

const setFileName = (fileName: FileName) => {
  updateSetting({ 'download.fileName': fileName })
}

const useActive = (type: FileName) => {
  const fileName = useSettingValue('download.fileName')
  const isActive = useMemo(() => fileName == type, [fileName, type])
  return isActive
}

const Item = ({ id, name }: {
  id: FileName
  name: string
}) => {
  const isActive = useActive(id)
  return <CheckBox marginBottom={3} check={isActive} label={name} onChange={() => { setFileName(id) }} need />
}

export default memo(() => {
  const t = useI18n()
  const list = useMemo(() => {
    return [
      {
        id: '歌名 - 歌手',
        name: t('setting__download_name1'),
      },
      {
        id: '歌手 - 歌名',
        name: t('setting__download_name2'),
      },
      {
        id: '歌名',
        name: t('setting__download_name3'),
      },
    ] as const
  }, [t])

  return (
    <SubTitle title={t('setting__download_name_title')}>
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
