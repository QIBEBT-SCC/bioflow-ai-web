'use client'

import {
  DownloadIcon,
  FolderArchiveIcon,
  Loader2Icon,
  TerminalIcon,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'
import { downloadDownstreamExport } from '@/app/actions/downstream'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import type { DownstreamWorkflowDetail } from '@/types/downstream'

export function DownstreamExportDialog({
  projectId,
  workflow,
  open,
  onOpenChangeAction,
}: {
  projectId: string
  workflow: DownstreamWorkflowDetail
  open: boolean
  onOpenChangeAction: (open: boolean) => void
}) {
  const t = useTranslations('Downstream.exportDialog')
  const [includeData, setIncludeData] = useState(true)
  const [maxDataMb, setMaxDataMb] = useState('50')
  const [downloading, setDownloading] = useState(false)

  const handleDownload = async () => {
    const parsedMb = Number.parseInt(maxDataMb, 10)
    const clampedMb = Number.isNaN(parsedMb)
      ? 50
      : Math.max(0, Math.min(500, parsedMb))

    setDownloading(true)
    try {
      const { blob, filename } = await downloadDownstreamExport(
        projectId,
        workflow.uid,
        { includeData, maxDataMb: clampedMb },
      )
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = filename
      document.body.append(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
      toast.success(t('downloadSuccess'))
      onOpenChangeAction(false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('downloadFailed'))
    } finally {
      setDownloading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChangeAction}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle className='flex items-center gap-2'>
            <FolderArchiveIcon className='size-4 text-primary' />
            <span>{t('title')}</span>
          </DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>

        <div className='space-y-4 py-2'>
          <div className='flex items-center justify-between gap-4 rounded-lg border p-3'>
            <div className='space-y-0.5'>
              <Label htmlFor='ds-export-include-data'>
                {t('includeDataLabel')}
              </Label>
              <p className='text-xs text-muted-foreground'>
                {t('includeDataHint')}
              </p>
            </div>
            <Switch
              id='ds-export-include-data'
              checked={includeData}
              onCheckedChange={setIncludeData}
            />
          </div>

          {includeData && (
            <div className='space-y-1.5'>
              <Label htmlFor='ds-export-max-mb'>{t('maxDataMbLabel')}</Label>
              <Input
                id='ds-export-max-mb'
                type='number'
                min={0}
                max={500}
                value={maxDataMb}
                onChange={(event) => setMaxDataMb(event.target.value)}
                className='h-8 w-40 font-mono text-xs'
              />
              <p className='text-xs text-muted-foreground'>
                {t('maxDataMbHint')}
              </p>
            </div>
          )}

          <div className='space-y-2 rounded-lg border bg-muted/20 p-3 text-xs'>
            <div className='flex items-center gap-1.5 font-medium text-muted-foreground'>
              <TerminalIcon className='size-3.5' />
              <span>{t('reproduceTitle')}</span>
            </div>
            <pre className='overflow-x-auto font-mono text-[11px]'>
              {'uv sync\nuv run python run_pipeline.py'}
            </pre>
            <p className='text-muted-foreground'>{t('contentsNote')}</p>
          </div>
        </div>

        <DialogFooter>
          <Button
            type='button'
            variant='outline'
            onClick={() => onOpenChangeAction(false)}
          >
            {t('cancel')}
          </Button>
          <Button
            type='button'
            disabled={downloading}
            onClick={() => void handleDownload()}
          >
            {downloading ? (
              <Loader2Icon className='animate-spin' />
            ) : (
              <DownloadIcon />
            )}
            {downloading ? t('exporting') : t('downloadZip')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
