'use client'

import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { useMemo } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { RunStatusBadge } from '@/components/workflow/run-status'
import { useRunTasks } from '@/hooks/use-workflow-monitor'
import { formatDurationSeconds } from '@/lib/run-duration'
import { RUN_STATUS_APPEARANCE } from '@/lib/status'
import { MonitorRows } from './monitor-rows'

function formatDuration(
  startTime: string | null,
  endTime: string | null,
  t: ReturnType<typeof useTranslations>,
) {
  if (!startTime) return '-'
  const start = new Date(startTime).getTime()
  const end = endTime ? new Date(endTime).getTime() : Date.now()
  return formatDurationSeconds((end - start) / 1000, (key, values) =>
    t(`duration.${key}`, values),
  )
}

export function RunTaskList({
  runUid,
  generation,
  settled,
  refetchInterval,
}: {
  runUid: string
  generation: number
  settled: boolean
  refetchInterval?: number | false
}) {
  const t = useTranslations('workflowMonitor.tasks')
  const taskT = useTranslations('task')
  const locale = useLocale()
  const {
    data: tasks = [],
    isLoading,
    isError,
    refetch,
  } = useRunTasks(runUid, generation, settled, refetchInterval)
  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      }),
    [locale],
  )

  if (isLoading) {
    return (
      <div className='space-y-2 rounded-lg border bg-background p-3'>
        {['task-1', 'task-2', 'task-3', 'task-4'].map((key) => (
          <Skeleton key={key} className='h-14 w-full' />
        ))}
      </div>
    )
  }

  if (isError) {
    return (
      <div className='flex min-h-32 flex-col items-center justify-center gap-3 rounded-lg border border-dashed bg-background p-6 text-sm text-muted-foreground'>
        <p>{t('loadError')}</p>
        <Button
          type='button'
          variant='outline'
          size='sm'
          onClick={() => refetch()}
        >
          {t('retry')}
        </Button>
      </div>
    )
  }

  if (tasks.length === 0) {
    return (
      <div className='flex min-h-32 items-center justify-center rounded-lg border border-dashed bg-background p-6 text-sm text-muted-foreground'>
        {t('empty')}
      </div>
    )
  }

  return (
    <div className='overflow-hidden rounded-lg border bg-background'>
      <MonitorRows
        items={tasks}
        height={380}
        rowHeight={60}
        minWidth={760}
        header={
          <div className='sticky top-0 z-10 grid grid-cols-[minmax(220px,1.7fr)_140px_170px_150px] border-b bg-muted/95 px-4 py-2.5 text-xs font-medium text-muted-foreground backdrop-blur'>
            <span>{t('name')}</span>
            <span>{t('status')}</span>
            <span>{t('startedAt')}</span>
            <span>{t('duration')}</span>
          </div>
        }
        renderRow={(task) => {
          const appearance = RUN_STATUS_APPEARANCE[task.status]
          return (
            <Link
              href={`/task/${task.uid}`}
              aria-label={t('open', { name: task.name })}
              className='grid h-full grid-cols-[minmax(220px,1.7fr)_140px_170px_150px] items-center border-b px-4 py-2.5 text-sm transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring'
            >
              <div className='min-w-0 pr-4'>
                <div className='flex min-w-0 items-center gap-1.5'>
                  <p className='truncate font-medium'>{task.name}</p>
                  {task.reused ? (
                    <Badge
                      variant='secondary'
                      className='shrink-0 px-1.5 py-0 text-[10px] font-normal'
                    >
                      {t('reused')}
                    </Badge>
                  ) : null}
                </div>
                <p className='mt-0.5 truncate text-xs text-muted-foreground'>
                  {task.item_name ? `${task.item_name} · ` : ''}
                  {task.node_type} · {task.definition_node_id}
                </p>
              </div>
              <div>
                <RunStatusBadge
                  status={task.status}
                  label={taskT(`status.${appearance.labelKey}`)}
                />
              </div>
              <span className='tabular-nums text-muted-foreground'>
                {task.start_time
                  ? dateFormatter.format(new Date(task.start_time))
                  : '-'}
              </span>
              <span className='tabular-nums text-muted-foreground'>
                {formatDuration(task.start_time, task.end_time, taskT)}
              </span>
            </Link>
          )
        }}
      />
      <div className='border-t bg-muted/20 px-4 py-2 text-xs text-muted-foreground'>
        {t('count', { count: tasks.length })}
      </div>
    </div>
  )
}
