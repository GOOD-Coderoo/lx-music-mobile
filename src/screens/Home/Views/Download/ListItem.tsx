import { useRef } from 'react'
import { View, TouchableOpacity } from 'react-native'
import { LIST_ITEM_HEIGHT } from '@/config/constant'
import { Icon } from '@/components/common/Icon'
import { createStyle, type RowInfo } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { scaleSizeH } from '@/utils/pixelRatio'
import Text from '@/components/common/Text'
import Badge from '@/components/common/Badge'

export const ITEM_HEIGHT = scaleSizeH(LIST_ITEM_HEIGHT + 10)

export default ({ item, index, onPress, onShowMenu, rowInfo }: {
  item: LX.Download.ListItem
  index: number
  onPress: (item: LX.Download.ListItem, index: number) => void
  onShowMenu: (item: LX.Download.ListItem, index: number, position: { x: number, y: number, w: number, h: number }) => void
  rowInfo: RowInfo
}) => {
  const theme = useTheme()
  const moreButtonRef = useRef<TouchableOpacity>(null)
  const handleShowMenu = () => {
    if (moreButtonRef.current?.measure) {
      moreButtonRef.current.measure((fx, fy, width, height, px, py) => {
        onShowMenu(item, index, { x: Math.ceil(px), y: Math.ceil(py), w: Math.ceil(width), h: Math.ceil(height) })
      })
    }
  }

  const musicInfo = item.metadata.musicInfo
  const statusColor = item.status == 'error'
    ? '#e24b4a'
    : item.status == 'completed'
      ? theme['c-primary-font']
      : theme['c-500']

  return (
    <View style={{ ...styles.listItem, width: rowInfo.rowWidth, height: ITEM_HEIGHT }}>
      <TouchableOpacity style={styles.listItemLeft} onPress={() => { onPress(item, index) }}>
        <View style={styles.itemInfo}>
          <Text numberOfLines={1}>{musicInfo.name}</Text>
          <View style={styles.listItemSingle}>
            <Badge>{item.metadata.ext.toUpperCase()}</Badge>
            <Text style={styles.listItemSingleText} size={11} color={theme['c-500']} numberOfLines={1}>
              {musicInfo.singer}
            </Text>
          </View>
          <View style={styles.statusRow}>
            <Text size={11} color={statusColor} numberOfLines={1} style={styles.statusText}>
              {item.statusText}
            </Text>
            {
              item.status == 'run' || item.status == 'pause'
                ? <Text size={11} color={theme['c-500']} numberOfLines={1}>
                    {item.progress.toFixed(1)}%{item.speed ? ` · ${item.speed}/s` : ''}
                  </Text>
                : null
            }
          </View>
          {
            item.status == 'run'
              ? <View style={styles.progressBarBg}>
                  <View style={{ ...styles.progressBar, backgroundColor: theme['c-primary'], width: `${Math.min(100, item.progress)}%` }} />
                </View>
              : null
          }
        </View>
      </TouchableOpacity>
      <TouchableOpacity onPress={handleShowMenu} ref={moreButtonRef} style={styles.moreButton}>
        <Icon name="dots-vertical" style={{ color: theme['c-350'] }} size={12} />
      </TouchableOpacity>
    </View>
  )
}

const styles = createStyle({
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  listItemLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: '100%',
    paddingLeft: 15,
  },
  itemInfo: {
    flexGrow: 1,
    flexShrink: 1,
    flexDirection: 'column',
    justifyContent: 'center',
  },
  listItemSingle: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  listItemSingleText: {
    paddingLeft: 5,
    flexShrink: 1,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  statusText: {
    flexShrink: 1,
    paddingRight: 8,
  },
  progressBarBg: {
    marginTop: 4,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(0,0,0,0.1)',
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: 2,
  },
  moreButton: {
    width: 36,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
})
