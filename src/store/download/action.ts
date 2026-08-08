import state from './state'

/**
 * 初始化下载列表（App 启动时从存储恢复后调用）
 */
export const setDownloadList = (list: LX.Download.ListItem[]) => {
  state.downloadList = list
  global.state_event.downloadListUpdated([...state.downloadList])
}

/**
 * 添加下载任务
 * @param tasks 新任务
 * @param addMusicLocationType 添加位置
 */
export const addDownloadTasks = (tasks: LX.Download.ListItem[], addMusicLocationType: LX.AddMusicLocationType) => {
  if (addMusicLocationType == 'top') {
    state.downloadList.unshift(...tasks)
  } else {
    state.downloadList.push(...tasks)
  }
  global.state_event.downloadListUpdated([...state.downloadList])
}

/**
 * 任务信息变更（状态/进度等，任务对象为原地修改，这里负责通知 UI 刷新）
 */
export const downloadTaskUpdated = () => {
  global.state_event.downloadListUpdated([...state.downloadList])
}

/**
 * 移除下载任务
 */
export const removeDownloadTasks = (ids: string[]) => {
  const idsSet = new Set(ids)
  state.downloadList = state.downloadList.filter(task => !idsSet.has(task.id))
  global.state_event.downloadListUpdated([...state.downloadList])
}
