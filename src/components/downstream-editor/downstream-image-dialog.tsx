'use client'

import { AlertTriangleIcon, DownloadIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { getDownstreamNodeArtifactUrl } from '@/app/actions/downstream'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { DownstreamFreshness } from '@/types/downstream'

export function DownstreamImageDialog({
  projectId,
  wfUid,
  nodeId,
  nodeLabel,
  outputPath,
  cacheKey,
  freshness,
  open,
  onOpenChangeAction,
}: {
  projectId: string
  wfUid: string
  nodeId: string | null
  nodeLabel?: string | null
  outputPath?: string | null
  cacheKey: string
  freshness: DownstreamFreshness
  open: boolean
  onOpenChangeAction: (open: boolean) => void
}) {
  const t = useTranslations('Downstream.imageDialog')

  if (!nodeId) return null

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
    <Dialog open={open} onOpenChange={onOpenChangeAction}>
      <DialogContent className='flex max-h-[90vh] flex-col sm:max-w-4xl'>
        <DialogHeader>
          <DialogTitle>{nodeLabel || nodeId}</DialogTitle>
          {outputPath && (
            <DialogDescription className='font-mono text-xs'>
              {outputPath}
            </DialogDescription>
          )}
        </DialogHeader>

        {freshness !== 'fresh' && (
          <Alert variant='warning' className='py-2'>
            <AlertTriangleIcon className='size-4' />
            <AlertDescription className='text-xs'>
              {t('staleWarning')}
            </AlertDescription>
          </Alert>
        )}

        <div className='flex min-h-60 flex-1 items-center justify-center overflow-auto rounded-xl border bg-muted/30 p-4'>
          {/* biome-ignore lint/performance/noImgElement: Authenticated dynamic backend PNG preview */}
          <img
            src={previewUrl}
            alt={nodeLabel || nodeId}
            className='max-h-[65vh] w-auto rounded-lg object-contain'
          />
        </div>

        <DialogFooter>
          <Button variant='outline' asChild>
            <a href={downloadSvgUrl} download>
              <DownloadIcon />
              {t('downloadSvg')}
            </a>
          </Button>
          <Button asChild>
            <a href={downloadPngUrl} download>
              <DownloadIcon />
              {t('downloadPng')}
            </a>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
