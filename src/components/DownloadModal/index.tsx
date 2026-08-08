import { useRef, useImperativeHandle, forwardRef, useState } from 'react'
import Modal, { type DownloadModalType as ModalType, type DownloadModalProps as ModalProps, type SelectInfo } from './DownloadModal'

export interface DownloadModalProps {
  onDownloaded?: ModalProps['onDownloaded']
}
export interface DownloadModalType {
  show: (info: SelectInfo) => void
}

export default forwardRef<DownloadModalType, DownloadModalProps>(({ onDownloaded }, ref) => {
  const modalRef = useRef<ModalType>(null)
  const [visible, setVisible] = useState(false)

  useImperativeHandle(ref, () => ({
    show(info) {
      if (visible) modalRef.current?.show(info)
      else {
        setVisible(true)
        requestAnimationFrame(() => {
          modalRef.current?.show(info)
        })
      }
    },
  }))

  return (
    visible
      ? <Modal ref={modalRef} onDownloaded={onDownloaded} />
      : null
  )
})
