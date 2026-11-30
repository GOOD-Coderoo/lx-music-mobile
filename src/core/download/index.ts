import settingState from '@/store/setting/state'
import downloadState from '@/store/download/state'
import { setDownloadList, addDownloadTasks, removeDownloadTasks as removeDownloadTasksFromStore, downloadTaskUpdated } from '@/store/download/action'
import { getDownloadList, saveDownloadList, clearDownloadList, getLocalMusicOrder, saveLocalMusicOrder } from '@/utils/data'
import { getMusicUrl } from '@/core/music/online'
import { toast } from '@/utils/tools'
import { log } from '@/utils/log'
import { LIST_IDS } from '@/config/constant'
import { createDownload, checkDownloadPath, type Downloader } from './downloader'
import { createDownloadInfo, buildSavePath, getExpectFileSize } from './utils'
import { writeMeta, saveLrc } from './meta'

// 正在下载的任务下载器
const dls = new Map<string, Downloader>()
// 每个任务的重试次数
const tryNum = new Map<string, number>()

const saveList = () => {
  saveDownloadList(downloadState.downloadList)
}

/**
 * 初始化下载列表（App 启动时调用）
 * 将上次未完成（运行中/等待中）的任务重置为暂停状态
 */
export const initDownloadList = async() => {
  const list = await getDownloadList()
  for (const downloadInfo of list) {
    switch (downloadInfo.status) {
      case 'run':
      case 'waiting':
        downloadInfo.status = 'pause'
        downloadInfo.statusText = global.i18n.t('download___status_paused')
        break
      default:
        break
    }
    // 恢复中断的进度显示
    downloadInfo.speed = ''
  }
  setDownloadList(list)
  saveList()
}

const setStatusText = (downloadInfo: LX.Download.ListItem, text: string) => {
  downloadInfo.statusText = text
  downloadTaskUpdated()
  saveList()
}

const setUrl = (downloadInfo: LX.Download.ListItem, url: string) => {
  downloadInfo.metadata.url = url
  saveList()
}

const updateFilePath = (downloadInfo: LX.Download.ListItem, filePath: string) => {
  downloadInfo.metadata.filePath = filePath
  saveList()
}

const setProgress = (downloadInfo: LX.Download.ListItem, progress: LX.Download.ProgressInfo) => {
  downloadInfo.total = progress.total
  downloadInfo.downloaded = progress.downloaded
  downloadInfo.speed = progress.speed
  downloadInfo.progress = progress.progress
  downloadTaskUpdated()
  // 进度节流落盘（saveDownloadList 内部 500ms 节流），重启后可恢复进度显示
  saveList()
}

const setStatus = (downloadInfo: LX.Download.ListItem, status: LX.Download.DownloadTaskStatus, statusText?: string) => {
  if (statusText == null) {
    switch (status) {
      case 'run':
        statusText = global.i18n.t('download___status_running')
        break
      case 'waiting':
        statusText = global.i18n.t('download___status_waiting')
        break
      case 'pause':
        statusText = global.i18n.t('download___status_paused')
        break
      case 'error':
        statusText = global.i18n.t('download___status_error')
        break
      case 'completed':
        statusText = global.i18n.t('download___status_completed')
        break
      default:
        statusText = ''
        break
    }
  }

  if (status == 'completed') downloadInfo.isComplate = true
  downloadInfo.statusText = statusText
  downloadInfo.status = status
  downloadTaskUpdated()
  saveList()
}

/**
 * 获取歌曲下载链接（对应桌面版 store/download/action.ts 的 getUrl）
 */
const getUrl = async(downloadInfo: LX.Download.ListItem, isRefresh: boolean = false): Promise<string> => {
  const toggleMusicInfo = downloadInfo.metadata.musicInfo.meta.toggleMusicInfo
  return (toggleMusicInfo
    ? getMusicUrl({
      musicInfo: toggleMusicInfo,
      isRefresh,
      quality: downloadInfo.metadata.quality,
      allowToggleSource: false,
    })
    : Promise.reject(new Error('not found'))).catch(() => {
    return getMusicUrl({
      musicInfo: downloadInfo.metadata.musicInfo,
      isRefresh,
      quality: downloadInfo.metadata.quality,
      allowToggleSource: settingState.setting['download.isUseOtherSource'],
    })
  }).catch(() => '')
}

/**
 * 链接失效，刷新链接（对应桌面版 handleRefreshUrl）
 */
const handleRefreshUrl = (downloadInfo: LX.Download.ListItem) => {
  setStatusText(downloadInfo, global.i18n.t('download_status_error_refresh_url'))
  void getUrl(downloadInfo, true)
    .then(url => {
      if (!url) {
        handleError(downloadInfo, global.i18n.t('download_status_error_url_failed'))
        return
      }
      setUrl(downloadInfo, url)
      const dl = dls.get(downloadInfo.id)
      if (!dl) return
      dl.refreshUrl(url)
      void dl.start()
    })
}

const handleError = (downloadInfo: LX.Download.ListItem, message?: string) => {
  setStatus(downloadInfo, 'error', message)
  dls.delete(downloadInfo.id)
  tryNum.delete(downloadInfo.id)
  void checkStartTask()
}

/**
 * 启动单个任务（对应桌面版 handleStartTask）
 */
const handleStartTask = async(downloadInfo: LX.Download.ListItem) => {
  if (!downloadInfo.metadata.url) {
    setStatusText(downloadInfo, global.i18n.t('download_status_url_getting'))
    const url = await getUrl(downloadInfo)
    if (!url) {
      handleError(downloadInfo, global.i18n.t('download_status_error_url_failed'))
      return
    }
    setUrl(downloadInfo, url)
    if (downloadInfo.status != 'run') return
  }

  const savePath = buildSavePath(downloadInfo)
  const filePath = `${savePath}/${downloadInfo.metadata.fileName}`
  if (downloadInfo.metadata.filePath != filePath) updateFilePath(downloadInfo, filePath)

  // 复用已存在的下载器（例如刷新链接后的重启）
  let dl = dls.get(downloadInfo.id)
  if (dl) {
    dl.updateSavePath(filePath)
    tryNum.set(downloadInfo.id, 0)
    void dl.start()
    return
  }

  // 路径预检
  const expectSize = getExpectFileSize(downloadInfo)
  const checkResult = await checkDownloadPath(filePath, savePath, settingState.setting['download.skipExistFile'], expectSize)
  if (checkResult) {
    // 同名完整文件已存在且设置为跳过：文件本身是好的，直接标记完成，不当成失败
    if (checkResult === 'download_status_error_check_path_exist') {
      downloadInfo.progress = 100
      downloadInfo.metadata.filePath = filePath
      setStatus(downloadInfo, 'completed', global.i18n.t('download_status_skip_exist'))
      global.app_event.myListMusicUpdate([LIST_IDS.LOCAL_MUSIC])
      void checkStartTask()
      return
    }
    handleError(downloadInfo, global.i18n.t(checkResult))
    return
  }
  if (downloadInfo.status != 'run') return

  setStatusText(downloadInfo, global.i18n.t('download_status_start'))

  tryNum.set(downloadInfo.id, 0)
  dl = createDownload({
    url: downloadInfo.metadata.url,
    filePath,
    onStart() {
      setStatus(downloadInfo, 'run')
    },
    onProgress(progress) {
      setProgress(downloadInfo, progress)
    },
    onCompleted() {
      downloadInfo.progress = 100
      dls.delete(downloadInfo.id)
      tryNum.delete(downloadInfo.id)
      setStatus(downloadInfo, 'completed')
      // 下载完成后写入标签与歌词文件（异步，不阻塞下一个任务）
      void writeMeta(downloadInfo)
      void saveLrc(downloadInfo)
      // 新下载的歌曲自动排到本地歌曲列表顶部（写入排序记录）
      void getLocalMusicOrder().then(order => {
        const filePath = downloadInfo.metadata.filePath
        if (filePath) saveLocalMusicOrder([filePath, ...order.filter(id => id != filePath)])
      })
      // 通知本地歌曲列表刷新（若当前正在查看该列表则自动更新）
      global.app_event.myListMusicUpdate([LIST_IDS.LOCAL_MUSIC])
      void checkStartTask()
    },
    onFail(statusCode) {
      // 响应状态码异常
      let retryNum = tryNum.get(downloadInfo.id) ?? 0
      tryNum.set(downloadInfo.id, ++retryNum)
      if (retryNum > 2) {
        handleError(downloadInfo, global.i18n.t('download_status_error_response') + (statusCode ? String(statusCode) : ''))
        return
      }
      switch (statusCode) {
        case 401:
        case 403:
        case 410:
          // 链接失效，刷新链接
          handleRefreshUrl(downloadInfo)
          break
        default: {
          const d = dls.get(downloadInfo.id)
          if (d) setTimeout(() => { void d.start() }, 1000)
          break
        }
      }
    },
    onError(err) {
      let retryNum = tryNum.get(downloadInfo.id) ?? 0
      tryNum.set(downloadInfo.id, ++retryNum)
      if (retryNum > 2) {
        handleError(downloadInfo, err.message)
        return
      }
      if (err.message.includes('ENOTFOUND') || err.message.includes('No address')) {
        handleRefreshUrl(downloadInfo)
        return
      }
      log.warn(`download error, retrying (${downloadInfo.metadata.fileName}): ${err.message}`)
      const d = dls.get(downloadInfo.id)
      if (d) setTimeout(() => { void d.start() }, 1000)
    },
    onStop() {
      log.info(`download stopped: ${downloadInfo.metadata.fileName}`)
    },
  })
  dls.set(downloadInfo.id, dl)
  void dl.start()
}

const startTask = (downloadInfo: LX.Download.ListItem) => {
  setStatus(downloadInfo, 'run')
  void handleStartTask(downloadInfo)
}

const getStartTask = (): LX.Download.ListItem | null => {
  let downloadCount = 0
  const waitList = downloadState.downloadList.filter(item => {
    if (item.status == 'waiting') return true
    if (item.status == 'run') ++downloadCount
    return false
  })
  return downloadCount < settingState.setting['download.maxDownloadNum'] ? waitList.shift() ?? null : null
}

/**
 * 检查并启动等待中的任务（对应桌面版 checkStartTask）
 */
export const checkStartTask = async() => {
  if (dls.size >= settingState.setting['download.maxDownloadNum']) return
  let result = getStartTask()
  while (result) {
    startTask(result)
    result = getStartTask()
  }
}

/**
 * 过滤重复任务
 *
 * 特殊处理：已存在的「已完成」任务（文件可能已被删除/移动）允许重新下载——
 * 先在 createDownloadTasks 中移除旧记录再创建新任务；其余状态（waiting/running/pause/error）
 * 仍拦截，避免重复创建或打断进行中的任务。
 */
const filterTask = (list: LX.Download.ListItem[], removeIds: string[]) => {
  const set = new Set<string>()
  for (const item of downloadState.downloadList) {
    if (removeIds.includes(item.id)) continue
    set.add(item.id)
  }
  return list.filter(item => {
    if (set.has(item.id)) return false
    set.add(item.id)
    return true
  })
}

/**
 * 创建下载任务
 * @param list 要下载的歌曲
 * @param quality 下载音质
 * @param listId 来源列表 id
 */
export const createDownloadTasks = (list: LX.Music.MusicInfoOnline[], quality: LX.Quality, listId?: string) => {
  if (!list.length) return
  if (!settingState.setting['download.enable']) {
    toast(global.i18n.t('download__disabled_tip'))
    return
  }
  const newTasks = list.map(musicInfo => createDownloadInfo(
    musicInfo,
    quality,
    settingState.setting['download.fileName'],
    global.lx.qualityList,
    listId,
  ))
  // 重新下载：已存在同 id 的「已完成」任务（文件可能已被删除/移动）时，
  // 先移除旧记录，再创建新任务，否则 filterTask 会拦截导致无法重新下载
  const newIds = new Set(newTasks.map(task => task.id))
  const removeIds = downloadState.downloadList
    .filter(task => task.status === 'completed' && newIds.has(task.id))
    .map(task => task.id)
  if (removeIds.length) {
    removeDownloadTasksFromStore(removeIds)
  }

  const tasks = filterTask(newTasks, removeIds)

  if (tasks.length) {
    addDownloadTasks(tasks, settingState.setting['list.addMusicLocationType'])
    saveList()
    global.app_event.downloadListUpdate()
    // 部分任务因已在列表中而被忽略时，提示用户，避免误以为按钮无响应
    const skippedCount = newTasks.length - tasks.length
    if (skippedCount > 0) {
      toast(global.i18n.t('download__already_in_list', { num: skippedCount }))
    }
  } else if (removeIds.length) {
    saveList()
    global.app_event.downloadListUpdate()
  } else {
    // 全部任务都已存在于下载列表（同歌曲同音质），给出明确提示
    toast(global.i18n.t('download__already_in_list', { num: newTasks.length }))
  }
  void checkStartTask()
}

/**
 * 开始下载任务
 */
export const startDownloadTasks = (list: LX.Download.ListItem[]) => {
  for (const downloadInfo of list) {
    switch (downloadInfo.status) {
      case 'pause':
      case 'error':
        if (dls.size < settingState.setting['download.maxDownloadNum']) startTask(downloadInfo)
        else setStatus(downloadInfo, 'waiting')
        break
      default:
        break
    }
  }
  void checkStartTask()
}

/**
 * 暂停下载任务
 */
export const pauseDownloadTasks = (list: LX.Download.ListItem[]) => {
  for (const downloadInfo of list) {
    switch (downloadInfo.status) {
      case 'run': {
        const dl = dls.get(downloadInfo.id)
        if (dl) {
          dl.stop()
          dls.delete(downloadInfo.id)
          tryNum.delete(downloadInfo.id)
        }
        setStatus(downloadInfo, 'pause')
        break
      }
      case 'waiting':
      case 'error':
        setStatus(downloadInfo, 'pause')
        break
      default:
        break
    }
  }
  void checkStartTask()
}

/**
 * 带重试的文件删除
 * 下载刚停止时底层句柄可能尚未释放，导致 unlink 抛 EBUSY；这里间隔重试若干次
 * @param filePath 目标文件
 * @param unlink 删除函数
 * @param existsFile 存在性检查函数
 */
const removeFileWithRetry = async(
  filePath: string,
  unlink: (path: string) => Promise<void>,
  existsFile: (path: string) => Promise<boolean>,
  retries: number = 4,
  interval: number = 300,
) => {
  for (let i = 0; i < retries; i++) {
    try {
      await unlink(filePath)
      return
    } catch (err: any) {
      // 文件本就不存在（可能已被手动删除），视为成功
      if (!await existsFile(filePath).catch(() => false)) return
      if (i === retries - 1) {
        log.error(`remove file failed after ${retries} retries (${filePath}): ${err?.message ?? err}`)
        return
      }
      await new Promise(resolve => setTimeout(resolve, interval))
    }
  }
}

/**
 * 移除下载任务
 * @param ids 要移除的任务 id
 * @param removeFile 已完成任务是否同时删除本地文件；未完成任务的半成品文件始终删除
 */
export const removeDownloadTasks = async(ids: string[], removeFile: boolean = false) => {
  const idSet = new Set(ids)
  const { unlink, existsFile } = await import('@/utils/fs')
  const pendingUnlink: string[] = []
  for (const task of downloadState.downloadList) {
    if (!idSet.has(task.id)) continue
    const dl = dls.get(task.id)
    if (dl) {
      dl.stop()
      dls.delete(task.id)
      tryNum.delete(task.id)
    }
    const filePath = task.metadata.filePath
    if (!filePath) continue
    // 未完成任务的半成品文件一律删除；已完成任务按 removeFile 决定
    if (!task.isComplate || removeFile) {
      pendingUnlink.push(filePath)
    }
  }
  // 先从列表移除，让 UI 立即响应
  removeDownloadTasksFromStore(ids)
  saveList()
  global.app_event.downloadListUpdate()
  void checkStartTask()

  // 再删文件：stopDownload 是异步生效的，底层文件句柄释放需要时间，
  // 立即 unlink 在部分机型上会因文件被占用而失败（EBUSY），因此重试几次
  for (const filePath of pendingUnlink) {
    void removeFileWithRetry(filePath, unlink, existsFile)
  }
}

/**
 * 清空所有下载任务
 */
export const clearDownloadTasks = async() => {
  for (const [, dl] of dls) dl.stop()
  dls.clear()
  tryNum.clear()
  await clearDownloadList()
  setDownloadList([])
  global.app_event.downloadListUpdate()
}
