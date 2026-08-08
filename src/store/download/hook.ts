import { useEffect, useState } from 'react'
import state from './state'

export const useDownloadList = () => {
  const [list, setList] = useState(state.downloadList)

  useEffect(() => {
    global.state_event.on('downloadListUpdated', setList)
    return () => {
      global.state_event.off('downloadListUpdated', setList)
    }
  }, [])

  return list
}
