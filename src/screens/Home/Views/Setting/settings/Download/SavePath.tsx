import { memo, useRef, useState } from 'react'
import { View } from 'react-native'
import ChoosePath, { type ChoosePathType } from '@/components/common/ChoosePath'
import Text from '@/components/common/Text'
import Button from '../../components/Button'
import SubTitle from '../../components/SubTitle'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { getDefaultSavePath } from '@/core/download/utils'

export default memo(() => {
  const t = useI18n()
  const theme = useTheme()
  const savePath = useSettingValue('download.savePath')
  const [visible, setVisible] = useState(false)
  const choosePathRef = useRef<ChoosePathType>(null)

  const handleChangePath = () => {
    const show = () => {
      choosePathRef.current?.show({
        title: t('setting__download_select_save_path'),
        dirOnly: true,
        filter: [],
      })
    }
    if (visible) show()
    else {
      setVisible(true)
      requestAnimationFrame(show)
    }
  }

  const onConfirmPath = (path: string) => {
    updateSetting({ 'download.savePath': path })
  }

  return (
    <SubTitle title={t('setting__download_path')}>
      <View style={styles.content}>
        <Text size={12} color={theme['c-500']} numberOfLines={2} style={styles.pathLabel}>
          {t('setting__download_path_label')}{savePath || getDefaultSavePath()}
        </Text>
        <Button onPress={handleChangePath}>
          <Text size={13}>{t('setting__download_path_change_btn')}</Text>
        </Button>
      </View>
      {visible ? <ChoosePath ref={choosePathRef} onConfirm={onConfirmPath} /> : null}
    </SubTitle>
  )
})

const styles = createStyle({
  content: {
    marginTop: 5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pathLabel: {
    flexShrink: 1,
    paddingRight: 10,
  },
})
