'use client'

import {
  DownloadIcon,
  EyeIcon,
  FileOutputIcon,
  FolderIcon,
  RefreshCwIcon,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { getDownstreamOutputFileUrl } from '@/app/actions/downstream'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { useDownstreamOutputs } from '@/hooks/use-downstream'
import type { RunFileNode } from '@/types/downstream'

const IMAGE_EXT_RE = /\.(png|svg|jpg|jpeg|webp)$/i

function OutputTreeRows({
  nodes,
  projectId,
  wfUid,
  depth = 0,
  onPreviewImage,
}: {
  nodes: RunFileNode[]
  projectId: string
  wfUid: string
  depth?: number
  onPreviewImage: (path: string) => void
}) {
  const t = useTranslations('Downstream.outputsDrawer')

  return (
    <div className='space-y-1'>
      {nodes.map((node) => {
        if (node.type === 'folder') {
          return (
            <div key={node.path} style={{ paddingLeft: depth * 12 }}>
              <div className='flex items-center gap-2 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground'>
                <FolderIcon className='size-3.5 shrink-0' />
                <span className='truncate font-mono'>{node.name}</span>
              </div>
              <OutputTreeRows
                nodes={node.children}
                projectId={projectId}
                wfUid={wfUid}
                depth={depth + 1}
                onPreviewImage={onPreviewImage}
              />
            </div>
          )
        }

        const isImage = IMAGE_EXT_RE.test(node.name)
        const downloadUrl = getDownstreamOutputFileUrl(
          projectId,
          wfUid,
          node.path,
          true,
        )
        return (
          <div
            key={node.path}
            style={{ paddingLeft: depth * 12 }}
            className='flex items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2 text-xs'
          >
            <div className='flex min-w-0 items-center gap-2'>
              <FileOutputIcon className='size-3.5 shrink-0 text-primary' />
              <span className='truncate font-mono'>{node.path}</span>
            </div>
            <div className='flex shrink-0 items-center gap-1'>
              {isImage && (
                <Button
                  type='button'
                  variant='ghost'
                  size='icon-xs'
                  title={t('preview')}
                  aria-label={t('preview')}
                  onClick={() => onPreviewImage(node.path)}
                >
                  <EyeIcon className='size-3.5' />
                </Button>
              )}
              <Button
                variant='ghost'
                size='icon-xs'
                title={t('download')}
                aria-label={t('download')}
                asChild
              >
                <a href={downloadUrl} download>
                  <DownloadIcon className='size-3.5' />
                </a>
              </Button>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function DownstreamOutputsDrawer({
  projectId,
  wfUid,
  open,
  onOpenChangeAction,
}: {
  projectId: string
  wfUid: string
  open: boolean
  onOpenChangeAction: (open: boolean) => void
}) {
  const t = useTranslations('Downstream.outputsDrawer')
  const { data, isLoading, refetch, isFetching } = useDownstreamOutputs(
    projectId,
    wfUid,
    open,
  )
  const [previewPath, setPreviewPath] = useState<string | null>(null)

  const items = data?.items ?? []

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChangeAction}>
        <SheetContent
          side='right'
          className='flex w-full flex-col gap-0 p-0 sm:max-w-lg'
        >
          <SheetHeader className='shrink-0 border-b px-5 py-4'>
            <div className='flex items-center justify-between pr-8'>
              <SheetTitle>{t('title')}</SheetTitle>
              <Button
                type='button'
                variant='ghost'
                size='icon-sm'
                disabled={isFetching}
                aria-label={t('refresh')}
                onClick={() => void refetch()}
              >
                <RefreshCwIcon
                  className={isFetching ? 'size-4 animate-spin' : 'size-4'}
                />
              </Button>
            </div>
            <SheetDescription>{t('description')}</SheetDescription>
          </SheetHeader>

          <div className='min-h-0 flex-1 overflow-y-auto p-5'>
            {isLoading ? (
              <div aria-busy='true' className='space-y-2'>
                <span className='sr-only'>{t('loading')}</span>
                <Skeleton className='h-10 rounded-lg' />
                <Skeleton className='h-10 rounded-lg' />
                <Skeleton className='h-10 rounded-lg' />
              </div>
            ) : items.length === 0 ? (
              <Empty className='border border-dashed py-12'>
                <EmptyHeader>
                  <EmptyMedia variant='icon'>
                    <FileOutputIcon className='size-5' />
                  </EmptyMedia>
                  <EmptyTitle>{t('emptyTitle')}</EmptyTitle>
                  <EmptyDescription>{t('emptyDescription')}</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <OutputTreeRows
                nodes={items}
                projectId={projectId}
                wfUid={wfUid}
                onPreviewImage={setPreviewPath}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>

      <Dialog
        open={Boolean(previewPath)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setPreviewPath(null)
        }}
      >
        <DialogContent className='sm:max-w-3xl'>
          <DialogHeader>
            <DialogTitle className='font-mono text-sm'>
              {previewPath}
            </DialogTitle>
            <DialogDescription>{t('previewDescription')}</DialogDescription>
          </DialogHeader>
          {previewPath && (
            <div className='flex max-h-[70vh] items-center justify-center overflow-auto rounded-lg border bg-muted/30 p-4'>
              {/* biome-ignore lint/performance/noImgElement: Authenticated dynamic backend image preview */}
              <img
                src={getDownstreamOutputFileUrl(
                  projectId,
                  wfUid,
                  previewPath,
                  false,
                )}
                alt={previewPath}
                className='max-h-[60vh] w-auto object-contain'
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
