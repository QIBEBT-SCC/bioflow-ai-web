'use client'

import {
  AlertTriangleIcon,
  DownloadIcon,
  ExternalLinkIcon,
  ImageIcon,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { getDownstreamNodeArtifactUrl } from '@/app/actions/downstream'
import { IconTooltipButton } from '@/components/project/run/preview-chrome'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { DownstreamFreshness } from '@/types/downstream'

export function DownstreamImageTab({
  projectId,
  wfUid,
  nodeId,
  nodeLabel,
  outputPath,
  cacheKey,
  freshness,
}: {
  projectId: string
  wfUid: string
  nodeId: string
  nodeLabel?: string | null
  outputPath?: string | null
  cacheKey: string
  freshness: DownstreamFreshness
}) {
  const t = useTranslations('Downstream.imageDialog')
  const tViewer = useTranslations('Project.runDetail.fileViewer')

  const previewUrl = getDownstreamNodeArtifactUrl(
    projectId,
    wfUid,
    nodeId,
    'png',
    false,
    cacheKey,
  )
  const downloadPngUrl = getDownstreamNodeArtifactUrl(
    projectId,
    wfUid,
    nodeId,
    'png',
    true,
    cacheKey,
  )
  const downloadSvgUrl = getDownstreamNodeArtifactUrl(
    projectId,
    wfUid,
    nodeId,
    'svg',
    true,
    cacheKey,
  )

  return (
    <div className='flex size-full min-h-0 flex-col'>
      <header className='flex h-11 shrink-0 items-center gap-3 border-b px-3'>
        <div className='flex min-w-0 flex-1 items-center gap-2'>
          <div className='flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary'>
            <ImageIcon className='size-4' />
          </div>
          <h2 className='min-w-0 truncate text-sm font-medium'>
            {nodeLabel || nodeId}
          </h2>
          <Badge variant='secondary' className='shrink-0 font-normal'>
            {tViewer('formats.image')}
          </Badge>
          {outputPath && (
            <code className='hidden truncate font-mono text-xs text-muted-foreground sm:inline'>
              {outputPath}
            </code>
          )}
        </div>

        <div className='flex shrink-0 items-center gap-1.5'>
          <IconTooltipButton
            label={tViewer('openInNewTab')}
            variant='ghost'
            asChild
          >
            <a href={previewUrl} target='_blank' rel='noopener noreferrer'>
              <ExternalLinkIcon />
            </a>
          </IconTooltipButton>
          <Button variant='outline' size='sm' asChild>
            <a href={downloadSvgUrl} download>
              <DownloadIcon className='size-3.5' />
              {t('downloadSvg')}
            </a>
          </Button>
          <Button size='sm' asChild>
            <a href={downloadPngUrl} download>
              <DownloadIcon className='size-3.5' />
              {t('downloadPng')}
            </a>
          </Button>
        </div>
      </header>

      {freshness !== 'fresh' && (
        <div className='shrink-0 border-b px-3 py-2'>
          <Alert variant='warning' className='py-2'>
            <AlertTriangleIcon className='size-4' />
            <AlertDescription className='text-xs'>
              {t('staleWarning')}
            </AlertDescription>
          </Alert>
        </div>
      )}

      <div className='flex min-h-0 flex-1 items-center justify-center overflow-auto bg-[repeating-conic-gradient(var(--muted)_0%_25%,transparent_0%_50%)] bg-size-[16px_16px] p-6'>
        {/* biome-ignore lint/performance/noImgElement: Authenticated dynamic backend PNG preview */}
        <img
          src={previewUrl}
          alt={nodeLabel || nodeId}
          className='max-h-full max-w-full object-contain'
        />
      </div>
    </div>
  )
}
