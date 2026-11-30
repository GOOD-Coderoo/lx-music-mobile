import { useMemo, useRef, useState, useCallback } from 'react'
import { View, FlatList, TouchableOpacity } from 'react-native'
import Text from '@/components/common/Text'
import { useDownloadList } from '@/store/download/hook'
import { startDownloadTasks, pauseDownloadTasks, removeDownloadTasks } from '@/core/download'
import { addTempPlayList } from '@/core/player/tempPlayList'
import { LIST_IDS } from '@/config/constant'
import { createStyle, getRowInfo, tipDialog, toast } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import { useWindowSize } from '@/utils/hooks'
import ListItem, { ITEM_HEIGHT } from './ListItem'
import ListMenu, { type ListMenuType, type Position, type SelectInfo } from './ListMenu'
import RemoveConfirmModal, { type RemoveConfirmModalType } from './RemoveConfirmModal'

type TabId = 'all' | 'runing' | 'finished' | 'error'

export default () => {
  const t = useI18n()
  const theme = useTheme()
  const downloadList = useDownloadList()
  const [activeTab, setActiveTab] = useState<TabId>('all')
  const listMenuRef = useRef<ListMenuType>(null)
  const removeConfirmRef = useRef<RemoveConfirmModalType>(null)
  const pendingRemoveInfo = useRef<SelectInfo | null>(null)
  const windowSize = useWindowSize()
  const rowInfo = useMemo(() => getRowInfo('full'), [windowSize.width])

  const tabs = useMemo(() => [
    { id: 'all' as const, label: t('download__all') },
    { id: 'runing' as const, label: t('download__running') },
    { id: 'finished' as const, label: t('download__finished') },
    { id: 'error' as const, label: t('download__error') },
  ], [t])

  const filteredList = useMemo(() => {
    switch (activeTab) {
      case 'runing':
        return downloadList.filter(item => item.status == 'run' || item.status == 'waiting')
      case 'finished':
        return downloadList.filter(item => item.status == 'completed')
      case 'error':
        return downloadList.filter(item => item.status == 'error')
      default:
        return downloadList
    }
  }, [downloadList, activeTab])

  const handlePlay = useCallback((downloadInfo: LX.Download.ListItem) => {
    const { filePath, musicInfo, ext } = downloadInfo.metadata
    // 下载完成后文件已在本地，构造本地歌曲信息走本地播放，离线也能播
    const playInfo: LX.Music.MusicInfoLocal = filePath
      ? {
          id: filePath,
          name: musicInfo.name,
          singer: musicInfo.singer,
          source: 'local',
          interval: musicInfo.interval,
          meta: {
            albumName: musicInfo.meta.albumName,
            filePath,
            songId: filePath,
            picUrl: '',
            ext,
          },
        }
      : musicInfo
    addTempPlayList([{ listId: LIST_IDS.DOWNLOAD, musicInfo: playInfo, isTop: true }])
  }, [])

  const handlePress = useCallback((item: LX.Download.ListItem) => {
    switch (item.status) {
      case 'run':
      case 'waiting':
        pauseDownloadTasks([item])
        break
      case 'completed':
        handlePlay(item)
        break
      default:
        startDownloadTasks([item])
        break
    }
  }, [handlePlay])

  const handleShowMenu = useCallback((item: LX.Download.ListItem, index: number, position: Position) => {
    listMenuRef.current?.show({ downloadInfo: item, index }, position)
  }, [])

  const handleMenuPlay = useCallback((info: SelectInfo) => {
    handlePlay(info.downloadInfo)
  }, [handlePlay])

  const handleOpenFile = useCallback((info: SelectInfo) => {
    void tipDialog({
      title: info.downloadInfo.metadata.fileName,
      message: info.downloadInfo.metadata.filePath,
    })
  }, [])

  const handleRemove = useCallback((info: SelectInfo) => {
    const { downloadInfo } = info
    // 未完成的任务直接移除（半成品文件由 removeDownloadTasks 一并删除），不再弹窗确认
    if (!downloadInfo.isComplate) {
      void removeDownloadTasks([downloadInfo.id]).then(() => {
        toast(t('download__remove_unfinished_done'))
      })
      return
    }
    pendingRemoveInfo.current = info
    removeConfirmRef.current?.show({
      musicName: downloadInfo.metadata.musicInfo.name,
    })
  }, [t])

  const handleRemoveConfirm = useCallback((removeFile: boolean) => {
    const info = pendingRemoveInfo.current
    pendingRemoveInfo.current = null
    if (!info) return
    void removeDownloadTasks([info.downloadInfo.id], removeFile).then(() => {
      toast(removeFile
        ? t('download__remove_finished_done_with_file')
        : t('download__remove_finished_done'))
    })
  }, [t])

  const renderItem = useCallback(({ item, index }: { item: LX.Download.ListItem, index: number }) => {
    return (
      <ListItem
        item={item}
        index={index}
        onPress={handlePress}
        onShowMenu={handleShowMenu}
        rowInfo={rowInfo}
      />
    )
  }, [handlePress, handleShowMenu, rowInfo])

  return (
    <View style={styles.container}>
      <View style={{ ...styles.tabBar, borderBottomColor: theme['c-border-background'] }}>
        {
          tabs.map(tab => (
            <TouchableOpacity
              key={tab.id}
              style={{ ...styles.tabItem, borderBottomColor: activeTab == tab.id ? theme['c-primary'] : 'rgba(0,0,0,0)' }}
              onPress={() => { setActiveTab(tab.id) }}
            >
              <Text size={13} color={activeTab == tab.id ? theme['c-primary-font'] : theme['c-font']}>{tab.label}</Text>
            </TouchableOpacity>
          ))
        }
      </View>
      {
        filteredList.length
          ? <FlatList
              style={styles.list}
              data={filteredList}
              renderItem={renderItem}
              keyExtractor={item => item.id}
              getItemLayout={(data, index) => ({ length: ITEM_HEIGHT, offset: ITEM_HEIGHT * index, index })}
              initialNumToRender={12}
              maxToRenderPerBatch={12}
              windowSize={8}
              removeClippedSubviews={true}
            />
          : <View style={styles.empty}>
              <Text size={14} color={theme['c-500']}>{t('user_api_empty')}</Text>
            </View>
      }
      <ListMenu
        ref={listMenuRef}
        onPlay={handleMenuPlay}
        onStart={info => { startDownloadTasks([info.downloadInfo]) }}
        onPause={info => { pauseDownloadTasks([info.downloadInfo]) }}
        onRemove={handleRemove}
        onOpenFile={handleOpenFile}
      />
      <RemoveConfirmModal ref={removeConfirmRef} onConfirm={handleRemoveConfirm} />
    </View>
  )
}

const styles = createStyle({
  container: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 0.5,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 8,
    borderBottomWidth: 2,
  },
  list: {
    flex: 1,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
