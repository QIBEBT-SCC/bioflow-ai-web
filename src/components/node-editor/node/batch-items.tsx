'use client'

import { useQuery } from '@tanstack/react-query'
import { cn } from 'cn'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { useRunLink } from '@/components/node-editor/run-link-context'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { RunStatusBadge, RunStatusIcon } from '@/components/workflow/run-status'
import { clientFetchV2 } from '@/lib/api-client'
import { runQueryKeys } from '@/lib/query-keys'
import { RUN_STATUS_APPEARANCE, statusToneClasses } from '@/lib/status'

interface ChildPage {
  total: number
  has_more: boolean
  data: {
    key: string
    name: string
    run_uid: string
    status: string
    started: boolean
    settled?: boolean
  }[]
}

const PROGRESS_SEGMENTS = [
  { key: 'succeeded', pulse: false },
  { key: 'failed', pulse: false },
  { key: 'cancelled', pulse: false },
  { key: 'running', pulse: true },
] as const

const BREAKDOWN_STATUSES = [
  'succeeded',
  'running',
  'pending',
  'failed',
  'cancelled',
] as const

export function BatchItems({
  runUid,
  nodeUid,
  counts,
}: {
  runUid: string
  nodeUid: string
  counts?: Record<string, number>
}) {
  const t = useTranslations('editor.foreach')
  const [open, setOpen] = useState(false)
  const runLink = useRunLink()
  const [offset, setOffset] = useState(0)
  const hasActiveBatchItems =
    (counts?.running ?? 0) + (counts?.pending ?? 0) > 0
  const items = useQuery({
    queryKey: runQueryKeys.foreachItems(runUid, nodeUid, offset),
    queryFn: () =>
      clientFetchV2<ChildPage>(`/runs/${runUid}/foreach/${nodeUid}/items`, {
        params: { offset: String(offset), limit: '50' },
      }),
    enabled: open,
    refetchInterval: (query) => {
      if (!open) return false
      if (hasActiveBatchItems) return 3000
      return query.state.data?.data.some((item) => !item.settled) ? 3000 : false
    },
  })

  const total = Math.max(0, counts?.total ?? 0)
  const succeeded = Math.max(0, counts?.succeeded ?? 0)
  const running = Math.max(0, counts?.running ?? 0)
  const pending = Math.max(0, counts?.pending ?? 0)
  const failed = Math.max(0, counts?.failed ?? 0)
  const cancelled = Math.max(0, counts?.cancelled ?? 0)
  const statusCounts = { succeeded, running, pending, failed, cancelled }
  const visibleBreakdownStatuses =
    cancelled > 0
      ? BREAKDOWN_STATUSES
      : BREAKDOWN_STATUSES.filter((status) => status !== 'cancelled')
  const percent = total > 0 ? Math.round((succeeded / total) * 100) : 0

  return (
    <>
      {counts && (
        <div className='space-y-2 rounded-md border bg-muted/30 p-2.5'>
          <div className='flex items-center justify-between gap-2 text-xs'>
            <span className='font-medium text-foreground'>{t('progress')}</span>
            <span className='flex items-center gap-1.5 tabular-nums'>
              <span className='font-medium text-foreground'>
                {succeeded}/{total}
              </span>
              <span className='text-muted-foreground'>{percent}%</span>
            </span>
          </div>

          <div
            role='progressbar'
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={succeeded}
            aria-label={t('stats', {
              total,
              pending,
              running,
              succeeded,
              failed,
            })}
            className='flex h-2 w-full overflow-hidden rounded-full bg-muted'
          >
            {PROGRESS_SEGMENTS.map(({ key, pulse }) => {
              const count = statusCounts[key]
              if (count <= 0 || total <= 0) return null
              const width = `${(count / total) * 100}%`
              return (
                <div
                  key={key}
                  style={{ width }}
                  className={cn(
                    'h-full transition-all duration-300',
                    statusToneClasses[RUN_STATUS_APPEARANCE[key].tone].dot,
                    pulse && 'animate-pulse motion-reduce:animate-none',
                  )}
                />
              )
            })}
          </div>

          <div className='grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]'>
            {visibleBreakdownStatuses.map((status) => {
              const count = statusCounts[status]
              const isEmpty = count === 0
              const tone = statusToneClasses[RUN_STATUS_APPEARANCE[status].tone]
              return (
                <div
                  key={status}
                  className='flex items-center justify-between gap-1.5'
                >
                  <span
                    className={cn(
                      'flex min-w-0 items-center gap-1',
                      isEmpty
                        ? 'text-muted-foreground/60'
                        : 'text-muted-foreground',
                    )}
                  >
                    <RunStatusIcon
                      status={status}
                      className={cn(
                        'size-3',
                        isEmpty && 'animate-none text-muted-foreground/60',
                      )}
                    />
                    <span className='truncate'>{t(`status.${status}`)}</span>
                  </span>
                  <span
                    className={cn(
                      'font-medium tabular-nums',
                      isEmpty ? 'text-muted-foreground/60' : tone.text,
                    )}
                  >
                    {count}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      )}
      <Button
        variant='outline'
        className='w-full'
        onClick={() => setOpen(true)}
      >
        {t('viewDetails')}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className='max-h-[80vh] overflow-y-auto'>
          <DialogHeader>
            <DialogTitle>{t('items')}</DialogTitle>
          </DialogHeader>
          {items.isPending && <p>{t('loading')}</p>}
          {items.error && <p role='alert'>{items.error.message}</p>}
          {items.data?.data.map((item) => {
            const rawStatus =
              item.settled === false && item.status === 'failed'
                ? 'running'
                : (item.status as
                    | 'pending'
                    | 'running'
                    | 'succeeded'
                    | 'failed'
                    | 'cancelled')
            const badgeStatus = item.started ? rawStatus : 'pending'
            return (
              <Link
                key={item.key}
                href={runLink(item.run_uid)}
                className='flex items-center justify-between gap-2 rounded border p-2 hover:bg-accent'
              >
                <span className='truncate'>{item.name}</span>
                <RunStatusBadge
                  status={badgeStatus}
                  label={item.started ? t(`status.${rawStatus}`) : t('waiting')}
                />
              </Link>
            )
          })}
          {items.data && (
            <div className='flex justify-between gap-2'>
              <Button
                disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - 50))}
              >
                {t('previous')}
              </Button>
              <span>
                {offset + 1}–{Math.min(offset + 50, items.data.total)} /{' '}
                {items.data.total}
              </span>
              <Button
                disabled={!items.data.has_more}
                onClick={() => setOffset(offset + 50)}
              >
                {t('next')}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
