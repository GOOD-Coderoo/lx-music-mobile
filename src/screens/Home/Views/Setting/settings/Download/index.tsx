import { memo } from 'react'

import Section from '../../components/Section'
import Enable from './Enable'
import SkipExistFile from './SkipExistFile'
import IsSavePathGroupByListName from './IsSavePathGroupByListName'
import SavePath from './SavePath'
import MaxDownloadNum from './MaxDownloadNum'
import IsUseOtherSource from './IsUseOtherSource'
import FileName from './FileName'
import IsEmbedPic from './IsEmbedPic'
import IsEmbedLyric from './IsEmbedLyric'
import IsEmbedLyricT from './IsEmbedLyricT'
import IsEmbedLyricR from './IsEmbedLyricR'
import IsEmbedLyricLx from './IsEmbedLyricLx'
import IsDownloadLrc from './IsDownloadLrc'
import IsDownloadTLrc from './IsDownloadTLrc'
import IsDownloadRLrc from './IsDownloadRLrc'
import IsDownloadLxLrc from './IsDownloadLxLrc'
import LrcFormat from './LrcFormat'
import { useI18n } from '@/lang'

export default memo(() => {
  const t = useI18n()

  return (
    <Section title={t('setting__download')}>
      <Enable />
      <SkipExistFile />
      <IsSavePathGroupByListName />
      <SavePath />
      <MaxDownloadNum />
      <IsUseOtherSource />
      <FileName />
      <IsEmbedPic />
      <IsEmbedLyric />
      <IsEmbedLyricT />
      <IsEmbedLyricR />
      <IsEmbedLyricLx />
      <IsDownloadLrc />
      <IsDownloadTLrc />
      <IsDownloadRLrc />
      <IsDownloadLxLrc />
      <LrcFormat />
    </Section>
  )
})
