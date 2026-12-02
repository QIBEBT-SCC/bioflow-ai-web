'use client'

import { AlertTriangleIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'
import {
  getDownstreamNodeTable,
  profileDownstreamNodeTable,
  queryDownstreamNodeTable,
} from '@/app/actions/downstream'
import {
  GenericTablePreview,
  type TablePreviewSource,
} from '@/components/project/run/table-preview'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import type { DownstreamFreshness } from '@/types/downstream'

export function DownstreamTableDrawer({
  projectId,
  wfUid,
  nodeId,
  nodeLabel,
  cacheKey,
  freshness,
  open,
  onOpenChangeAction,
}: {
  projectId: string
  wfUid: string
  nodeId: string | null
  nodeLabel?: string | null
  cacheKey: string
  freshness: DownstreamFreshness
  open: boolean
  onOpenChangeAction: (open: boolean) => void
}) {
  const t = useTranslations('Downstream.tableDrawer')
  const [staleFromQuery, setStaleFromQuery] = useState(false)

  const source = useMemo<TablePreviewSource | null>(() => {
    if (!nodeId) return null
    return {
      key: `${projectId}:${wfUid}:${nodeId}:${cacheKey}`,
      getMeta: async (signal) => {
        const res = await getDownstreamNodeTable(
          projectId,
          wfUid,
          nodeId,
          0,
          50,
          signal,
        )
        setStaleFromQuery(res.is_stale)
        return {
          kind: res.kind,
          supported: true,
          file_size: res.file_size,
          row_count: res.row_count,
          delimiter: res.delimiter ?? null,
          columns: res.columns,
        }
      },
      getPage: async (query, signal) => {
        const res = await queryDownstreamNodeTable(
          projectId,
          wfUid,
          nodeId,
          query,
          signal,
        )
        setStaleFromQuery(res.is_stale)
        return res
      },
      getProfile: async (column, filters, signal) => {
        const res = await profileDownstreamNodeTable(
          projectId,
          wfUid,
          nodeId,
          column,
          filters,
          signal,
        )
        setStaleFromQuery(res.is_stale)
        return res
      },
    }
  }, [projectId, wfUid, nodeId, cacheKey])

  const isStale = freshness !== 'fresh' || staleFromQuery

  return (
    <Sheet open={open} onOpenChange={onOpenChangeAction}>
      <SheetContent
        side='right'
        className='flex w-full flex-col gap-0 p-0 sm:max-w-5xl'
      >
        <SheetHeader className='shrink-0 border-b px-5 py-4'>
          <SheetTitle className='flex items-center gap-2'>
            <span>{nodeLabel || nodeId || t('title')}</span>
            {nodeId && (
              <code className='font-mono text-xs font-normal text-muted-foreground'>
                .cache/{nodeId}.parquet
              </code>
            )}
          </SheetTitle>
          <SheetDescription>{t('description')}</SheetDescription>
        </SheetHeader>
        <div className='min-h-0 flex-1'>
          {source && (
            <GenericTablePreview
              source={source}
              active={open}
              staleNotice={
                isStale ? (
                  <Alert variant='warning' className='py-2'>
                    <AlertTriangleIcon className='size-4' />
                    <AlertDescription className='text-xs'>
                      {t('staleWarning')}
                    </AlertDescription>
                  </Alert>
                ) : undefined
              }
            />
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
