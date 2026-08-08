import { useMemo, useRef, useImperativeHandle, forwardRef, useState } from 'react'
import { useI18n } from '@/lang'
import Menu, { type MenuType, type Position } from '@/components/common/Menu'

export interface SelectInfo {
  downloadInfo: LX.Download.ListItem
  index: number
}
const initSelectInfo = {}

export interface ListMenuProps {
  onPlay: (selectInfo: SelectInfo) => void
  onStart: (selectInfo: SelectInfo) => void
  onPause: (selectInfo: SelectInfo) => void
  onRemove: (selectInfo: SelectInfo) => void
  onOpenFile: (selectInfo: SelectInfo) => void
}
export interface ListMenuType {
  show: (selectInfo: SelectInfo, position: Position) => void
}

export type {
  Position,
}

export default forwardRef<ListMenuType, ListMenuProps>((props: ListMenuProps, ref) => {
  const t = useI18n()
  const [visible, setVisible] = useState(false)
  const menuRef = useRef<MenuType>(null)
  const [selectInfo, setSelectInfo] = useState<SelectInfo>(initSelectInfo as SelectInfo)

  useImperativeHandle(ref, () => ({
    show(info, position) {
      setSelectInfo(info)
      if (visible) menuRef.current?.show(position)
      else {
        setVisible(true)
        requestAnimationFrame(() => {
          menuRef.current?.show(position)
        })
      }
    },
  }))

  const menus = useMemo(() => {
    const status = selectInfo.downloadInfo?.status
    const isComplate = selectInfo.downloadInfo?.isComplate
    return [
      ...(isComplate ? [{ action: 'play', label: t('play') }] : []),
      ...(isComplate ? [{ action: 'openFile', label: t('download__open_file') }] : []),
      ...(status == 'run' || status == 'waiting'
        ? [{ action: 'pause', label: t('pause') }]
        : isComplate ? [] : [{ action: 'start', label: t('download__start') }]),
      { action: 'remove', label: t('delete') },
    ] as Array<{ action: string, label: string }>
  }, [t, selectInfo])

  const handleMenuPress = ({ action }: typeof menus[number]) => {
    const info = selectInfo
    switch (action) {
      case 'play':
        props.onPlay(info)
        break
      case 'openFile':
        props.onOpenFile(info)
        break
      case 'start':
        props.onStart(info)
        break
      case 'pause':
        props.onPause(info)
        break
      case 'remove':
        props.onRemove(info)
        break
      default:
        break
    }
  }

  return (
    visible
      ? <Menu ref={menuRef} menus={menus} onPress={handleMenuPress} />
      : null
  )
})
