'use client'

import { AlertTriangleIcon, Table2Icon } from 'lucide-react'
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
import { Badge } from '@/components/ui/badge'
import type { DownstreamFreshness } from '@/types/downstream'

export function DownstreamTableTab({
  projectId,
  wfUid,
  nodeId,
  nodeLabel,
  sourcePath,
  cacheKey,
  freshness,
  active,
}: {
  projectId: string
  wfUid: string
  nodeId: string
  nodeLabel?: string | null
  sourcePath: string
  cacheKey: string
  freshness: DownstreamFreshness
  active: boolean
}) {
  const t = useTranslations('Downstream.tableDrawer')
  const tFormats = useTranslations('Project.runDetail.fileViewer.formats')
  const [staleFromQuery, setStaleFromQuery] = useState(false)

  const source = useMemo<TablePreviewSource>(
    () => ({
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
    }),
    [projectId, wfUid, nodeId, cacheKey],
  )

  const isStale = freshness !== 'fresh' || staleFromQuery

  return (
    <div className='flex size-full min-h-0 flex-col'>
      <header className='flex h-11 shrink-0 items-center gap-3 border-b px-3'>
        <div className='flex min-w-0 flex-1 items-center gap-2'>
          <div className='flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary'>
            <Table2Icon className='size-4' />
          </div>
          <h2 className='min-w-0 truncate text-sm font-medium'>
            {nodeLabel || nodeId}
          </h2>
          <Badge variant='secondary' className='shrink-0 font-normal'>
            {tFormats('table')}
          </Badge>
          {sourcePath && (
            <code className='hidden truncate font-mono text-xs text-muted-foreground sm:inline'>
              {sourcePath}
            </code>
          )}
        </div>
      </header>
      <div className='min-h-0 flex-1 overflow-hidden'>
        <GenericTablePreview
          source={source}
          active={active}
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
      </div>
    </div>
  )
}
