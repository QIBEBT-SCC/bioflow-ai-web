'use client'

import { useQuery } from '@tanstack/react-query'
import { cn } from 'cn'
import { ChevronLeft, ChevronRight, Download } from 'lucide-react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  createMessageTablePreviewSource,
  getMessageFilePreview,
  getMessageFileUrl,
} from '@/app/actions/agent'
import { Markdown } from '@/components/markdown'
import { FileViewer } from '@/components/project/run/file-viewer'
import {
  PreviewEmpty,
  PreviewError,
  PreviewLoading,
} from '@/components/project/run/preview-chrome'
import {
  formatBytes,
  GenericTablePreview,
} from '@/components/project/run/table-preview'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { ClientApiError } from '@/lib/api-client'
import type { AgentFileReferencePart } from '@/types/agent'

export interface MessageFileSelection {
  messageUid: string
  file: AgentFileReferencePart
  images: AgentFileReferencePart[]
}

function PreviewImage({ data, alt }: { data: Blob; alt: string }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    const url = URL.createObjectURL(data)
    setSrc(url)
    return () => URL.revokeObjectURL(url)
  }, [data])
  return (
    src && (
      <div className='relative min-h-0 flex-1'>
        <Image
          fill
          unoptimized
          src={src}
          alt={alt}
          className='object-contain p-3'
        />
      </div>
    )
  )
}

function previewErrorKey(error: unknown) {
  if (error instanceof ClientApiError) {
    switch (error.status) {
      case 404:
        return 'missing'
      case 409:
        return 'restarted'
      case 413:
        return 'too_large'
      case 415:
      case 422:
        return 'unavailable'
    }
  }
  return 'failed'
}

function MarkdownPreview({ content }: { content: string }) {
  const t = useTranslations('Chat.files')
  const [sourceView, setSourceView] = useState(false)
  return (
    <>
      <div className='flex gap-1 border-b px-4 py-2'>
        <Button
          size='sm'
          variant={sourceView ? 'ghost' : 'secondary'}
          onClick={() => setSourceView(false)}
        >
          {t('preview')}
        </Button>
        <Button
          size='sm'
          variant={sourceView ? 'secondary' : 'ghost'}
          onClick={() => setSourceView(true)}
        >
          {t('source')}
        </Button>
      </div>
      <ScrollArea className='min-h-0 flex-1 p-4'>
        {sourceView ? (
          <pre className='whitespace-pre-wrap break-words font-mono text-sm'>
            {content}
          </pre>
        ) : (
          <Markdown>{content}</Markdown>
        )}
      </ScrollArea>
    </>
  )
}

function ImageNavigation({
  selection,
  onChange,
}: {
  selection: MessageFileSelection
  onChange: (selection: MessageFileSelection) => void
}) {
  const t = useTranslations('Chat.files')
  const { file, images } = selection
  const index = images.findIndex((image) => image.id === file.id)
  const move = (step: number) =>
    onChange({
      ...selection,
      file: images[(index + step + images.length) % images.length],
    })
  return (
    <div className='flex items-center gap-1'>
      <Button
        size='icon-sm'
        variant='ghost'
        aria-label={t('previous')}
        onClick={() => move(-1)}
      >
        <ChevronLeft />
      </Button>
      <span
        className='text-muted-foreground text-xs tabular-nums'
        aria-live='polite'
      >
        {index + 1} / {images.length}
      </span>
      <Button
        size='icon-sm'
        variant='ghost'
        aria-label={t('next')}
        onClick={() => move(1)}
      >
        <ChevronRight />
      </Button>
    </div>
  )
}

export function MessageFileDialog({
  projectId,
  selection,
  onChange,
}: {
  projectId: string
  selection: MessageFileSelection
  onChange: (selection: MessageFileSelection | null) => void
}) {
  const { messageUid, file, images } = selection
  const t = useTranslations('Chat.files')
  const viewUrl = getMessageFileUrl(projectId, messageUid, file.id)
  const downloadUrl = getMessageFileUrl(
    projectId,
    messageUid,
    file.id,
    'download',
  )
  const table = useMemo(
    () =>
      file.kind === 'table'
        ? createMessageTablePreviewSource(projectId, messageUid, file.id)
        : null,
    [projectId, messageUid, file.id, file.kind],
  )
  const { data, error, isLoading } = useQuery({
    queryKey: ['message-file', viewUrl],
    queryFn: ({ signal }) =>
      getMessageFilePreview(projectId, messageUid, file, signal),
    enabled: !table && file.kind !== 'file',
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  })
  const formatError = useCallback(
    (cause: unknown) => t(previewErrorKey(cause)),
    [t],
  )
  const viewer =
    file.kind === 'pdf' || file.kind === 'json' || file.kind === 'text'
      ? file.kind
      : null
  const gone =
    error instanceof ClientApiError && [404, 409].includes(error.status)
  const content = typeof data === 'string' ? data : undefined

  function renderPreview() {
    if (viewer) {
      return (
        <FileViewer
          active
          fileName={file.filename}
          fileType={viewer}
          path={file.href}
          viewUrl={gone ? '' : viewUrl}
          downloadUrl={gone ? '' : downloadUrl}
          content={content}
          loading={isLoading}
          error={error ? formatError(error) : undefined}
        />
      )
    }
    if (table)
      return (
        <GenericTablePreview source={table} active formatError={formatError} />
      )
    if (file.kind === 'file') {
      return (
        <PreviewEmpty
          title={t('unsupported')}
          description={t('download_hint')}
        />
      )
    }
    if (error) return <PreviewError message={formatError(error)} />
    if (isLoading) return <PreviewLoading label={t('loading')} />
    if (data instanceof Blob) {
      return (
        <PreviewImage
          key={file.id}
          data={data}
          alt={file.label || file.filename}
        />
      )
    }
    return <MarkdownPreview content={content ?? ''} />
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onChange(null)
      }}
    >
      <DialogContent
        className={cn(
          'flex flex-col gap-0 overflow-hidden p-0',
          file.kind === 'file' ? 'sm:max-w-md' : 'h-[85vh] sm:max-w-5xl',
          viewer && '[&>button]:top-1.5 [&_header]:pr-14',
        )}
      >
        <DialogHeader
          className={
            viewer
              ? 'sr-only'
              : 'flex-row items-center gap-3 border-b p-4 pr-14'
          }
        >
          <div className='min-w-0 flex-1'>
            <DialogTitle className='truncate' title={file.filename}>
              {file.filename}
            </DialogTitle>
            <DialogDescription className='mt-1 text-xs'>
              {formatBytes(file.size)}
            </DialogDescription>
          </div>
          {file.kind === 'image' && images.length > 1 && (
            <ImageNavigation selection={selection} onChange={onChange} />
          )}
          {!viewer && !gone && (
            <Button asChild size='sm' variant='outline'>
              <a
                href={downloadUrl}
                download={file.filename}
                aria-label={t('download')}
                title={t('download')}
              >
                <Download />
                <span className='hidden sm:inline'>{t('download')}</span>
              </a>
            </Button>
          )}
        </DialogHeader>
        {renderPreview()}
      </DialogContent>
    </Dialog>
  )
}
