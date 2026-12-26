'use client'

import { useQueryClient } from '@tanstack/react-query'
import {
  ActivityIcon,
  CheckCircle2Icon,
  CircleSlashIcon,
  Clock3Icon,
  Loader2Icon,
  PauseIcon,
  RefreshCwIcon,
  XCircleIcon,
} from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'
import {
  PageContainer,
  PageHeader,
  PageShell,
} from '@/components/layout/page-shell'
import { TaskTimeline } from '@/components/task/task-timeline'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { RunTables } from '@/components/workflow/run-table'
import { useWorkflowEvents } from '@/hooks/use-workflow-events'
import { useRunStats } from '@/hooks/use-workflow-monitor'
import { monitorQueryKeys } from '@/lib/query-keys'
import type { WorkflowRunStatisticsV2 } from '@/types/workflow-v2'

export default function WorkflowPage() {
  const t = useTranslations('workflowMonitor')
  const locale = useLocale()
  const queryClient = useQueryClient()
  const [live, setLive] = useState(true)
  useWorkflowEvents(live)
  const { data: runStats, dataUpdatedAt, isError } = useRunStats()
  const timeFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      }),
    [locale],
  )

  const handleForceRefresh = () => {
    void queryClient.invalidateQueries({ queryKey: monitorQueryKeys.all })
  }

  return (
    <PageShell breadcrumbs={[{ label: t('title') }]}>
      <PageContainer size='wide'>
        <div className='grid items-start gap-x-6 gap-y-6 2xl:grid-cols-[13rem_minmax(0,1fr)]'>
          <PageHeader
            className='mb-0 2xl:col-start-2'
            title={t('title')}
            description={t('description')}
            actions={
              <>
                <div className='flex h-9 items-center gap-2 rounded-md border bg-card px-3 text-sm text-muted-foreground'>
                  <Clock3Icon className='size-4' />
                  <span className='tabular-nums'>
                    {t('refresh.updatedAt', {
                      time: dataUpdatedAt
                        ? timeFormatter.format(dataUpdatedAt)
                        : '—',
                    })}
                  </span>
                </div>
                <Button
                  type='button'
                  variant='outline'
                  aria-label={live ? t('refresh.pause') : t('refresh.live')}
                  title={live ? t('refresh.pause') : t('refresh.live')}
                  onClick={() => setLive((current) => !current)}
                >
                  {live ? (
                    <span className='size-2 rounded-full bg-emerald-500' />
                  ) : (
                    <PauseIcon className='size-4' />
                  )}
                  {live ? t('refresh.live') : t('refresh.paused')}
                </Button>
                <Button
                  type='button'
                  variant='outline'
                  size='icon'
                  onClick={handleForceRefresh}
                  title={t('refresh.manual')}
                  aria-label={t('refresh.manual')}
                >
                  <RefreshCwIcon className='size-4' />
                </Button>
              </>
            }
          />

          <div className='2xl:sticky 2xl:top-0 2xl:col-start-1 2xl:row-start-2'>
            {isError && (
              <p role='alert' className='text-sm text-destructive'>
                {t('refresh.error')}
              </p>
            )}
            <RunStatsSidebar stats={runStats} />
          </div>

          <div className='min-w-0 space-y-6 2xl:col-start-2 2xl:row-start-2'>
            <TaskTimeline />

            <section className='space-y-4'>
              <div>
                <h2 className='text-lg font-semibold tracking-tight'>
                  {t('table.title')}
                </h2>
                <p className='mt-1 text-sm text-muted-foreground'>
                  {t('table.description')}
                </p>
              </div>
              <RunTables />
            </section>
          </div>
        </div>
      </PageContainer>
    </PageShell>
  )
}

function RunStatsSidebar({ stats }: { stats?: WorkflowRunStatisticsV2 }) {
  const t = useTranslations('workflowMonitor.stats')
  const cards = [
    {
      key: 'total',
      value: stats?.total ?? '—',
      icon: ActivityIcon,
      iconClassName: 'text-muted-foreground',
      valueClassName: '',
    },
    {
      key: 'pending',
      value: stats?.pending ?? '—',
      icon: Clock3Icon,
      iconClassName: 'text-warning',
      valueClassName: 'text-warning',
    },
    {
      key: 'running',
      value: stats?.running ?? '—',
      icon: Loader2Icon,
      iconClassName: 'text-info',
      valueClassName: 'text-info',
    },
    {
      key: 'succeeded',
      value: stats?.succeeded ?? '—',
      icon: CheckCircle2Icon,
      iconClassName: 'text-success',
      valueClassName: 'text-success',
    },
    {
      key: 'failed',
      value: stats?.failed ?? '—',
      icon: XCircleIcon,
      iconClassName: 'text-destructive',
      valueClassName: 'text-destructive',
    },
    {
      key: 'cancelled',
      value: stats?.cancelled ?? '—',
      icon: CircleSlashIcon,
      iconClassName: 'text-muted-foreground',
      valueClassName: 'text-muted-foreground',
    },
  ] as const

  return (
    <aside>
      <Card className='gap-0 overflow-hidden py-0'>
        <CardHeader className='hidden border-b px-4 py-3 2xl:flex'>
          <CardTitle className='text-sm font-medium'>{t('title')}</CardTitle>
        </CardHeader>
        <CardContent className='grid grid-cols-2 gap-1 p-2 sm:grid-cols-3 lg:grid-cols-6 2xl:grid-cols-1'>
          {cards.map((card) => {
            const Icon = card.icon
            return (
              <div
                key={card.key}
                className='flex min-w-0 items-center gap-2 rounded-md px-2 py-2.5 transition-colors hover:bg-muted/50'
              >
                <Icon className={`size-4 shrink-0 ${card.iconClassName}`} />
                <span className='min-w-0 flex-1 truncate text-xs text-muted-foreground'>
                  {t(`${card.key}.label`)}
                </span>
                <span
                  className={`text-base font-semibold tabular-nums ${card.valueClassName}`}
                >
                  {card.value}
                </span>
              </div>
            )
          })}
        </CardContent>
      </Card>
    </aside>
  )
}
