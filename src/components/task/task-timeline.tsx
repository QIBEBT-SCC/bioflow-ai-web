'use client'

import { cn } from 'cn'
import { CalendarRangeIcon, Clock3Icon, Loader2Icon } from 'lucide-react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useMemo, useState } from 'react'
import type { TimelineTask } from '@/app/actions/workflow-monitor'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { MonitorRows } from '@/components/workflow/monitor-rows'
import { RunStatusIcon } from '@/components/workflow/run-status'
import { useTimeline } from '@/hooks/use-workflow-monitor'
import { formatDurationSeconds } from '@/lib/run-duration'
import { RUN_STATUS_APPEARANCE, statusToneClasses } from '@/lib/status'
import { NodeRunStatusV2 } from '@/types/workflow-v2'

const RANGE_OPTIONS = [
  { minutes: 4320, labelKey: 'last3Days' },
  { minutes: 1440, labelKey: 'last24Hours' },
  { minutes: 360, labelKey: 'last6Hours' },
  { minutes: 60, labelKey: 'last1Hour' },
  { minutes: 10, labelKey: 'last10Minutes' },
] as const

type TimelineNodeStatus = Exclude<NodeRunStatusV2, NodeRunStatusV2.BLOCKED>

// Filter order for the status chips.
const STATUS_OPTIONS = (
  [
    NodeRunStatusV2.RUNNING,
    NodeRunStatusV2.QUEUED,
    NodeRunStatusV2.READY,
    NodeRunStatusV2.PENDING,
    NodeRunStatusV2.SUCCEEDED,
    NodeRunStatusV2.FAILED,
    NodeRunStatusV2.CANCELLED,
  ] satisfies TimelineNodeStatus[]
).map((value) => ({ value, ...RUN_STATUS_APPEARANCE[value] }))

const ACTIVE_NODE_RUN_STATUSES = new Set<NodeRunStatusV2>([
  NodeRunStatusV2.PENDING,
  NodeRunStatusV2.READY,
  NodeRunStatusV2.QUEUED,
  NodeRunStatusV2.RUNNING,
])

type RangeMinutes = (typeof RANGE_OPTIONS)[number]['minutes']
type StatusFilter = TimelineNodeStatus | 'all'

interface TimelineItem
  extends Pick<TimelineTask, 'uid' | 'name' | 'run_name' | 'owner_username'> {
  status: TimelineNodeStatus
  startTime: number
  endTime: number
  startPercent: number
  widthPercent: number
}

function parseTime(value?: string | null) {
  if (!value) return null
  const time = new Date(value).getTime()
  return Number.isNaN(time) ? null : time
}

function normalizeTasks(tasks: TimelineTask[]) {
  return tasks
    .flatMap((task) => {
      const startTime =
        parseTime(task.start_time) ?? parseTime(task.create_time)
      if (startTime === null || task.status === NodeRunStatusV2.BLOCKED)
        return []
      const endTime =
        parseTime(task.end_time) ??
        (ACTIVE_NODE_RUN_STATUSES.has(task.status) ? null : startTime)
      return [{ task, status: task.status, startTime, endTime }]
    })
    .sort((a, b) => b.startTime - a.startTime)
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

export function TaskTimeline({
  refetchInterval,
}: {
  refetchInterval?: number | false
}) {
  const [rangeMinutes, setRangeMinutes] = useState<RangeMinutes>(1440)
  const t = useTranslations('task.timeline')
  const [selected, setSelected] = useState<Set<TimelineNodeStatus>>(
    () => new Set(),
  )
  const [now, setNow] = useState(() => Date.now())
  const { data, dataUpdatedAt, isFetching, isLoading, isError } = useTimeline(
    rangeMinutes,
    refetchInterval,
  )
  const tasks = useMemo(() => normalizeTasks(data?.data ?? []), [data?.data])

  function toggleStatus(status: StatusFilter) {
    setSelected((current) => {
      if (status === 'all') return new Set<TimelineNodeStatus>()
      const next = new Set(current)
      if (next.has(status)) next.delete(status)
      else next.add(status)
      return next
    })
  }

  useEffect(() => {
    // Short ranges need a finer clock so the axis doesn't jump visibly.
    const timer = window.setInterval(
      () => setNow(Date.now()),
      rangeMinutes <= 60 ? 5_000 : 30_000,
    )
    return () => window.clearInterval(timer)
  }, [rangeMinutes])

  const handleRangeChange = (minutes: RangeMinutes) => {
    setNow(Date.now())
    setRangeMinutes(minutes)
  }

  const effectiveNow = Math.max(now, dataUpdatedAt)

  const timeline = useMemo(() => {
    const rangeEnd = effectiveNow
    const rangeStart = rangeEnd - rangeMinutes * 60 * 1000
    const duration = rangeEnd - rangeStart
    const ticks = Array.from({ length: 6 }, (_, index) => {
      const percent = index * 20
      return {
        percent,
        time: rangeStart + duration * (percent / 100),
      }
    })

    const items: TimelineItem[] = []
    for (const { task, status, startTime, endTime: recordedEnd } of tasks) {
      const endTime = Math.max(startTime, recordedEnd ?? rangeEnd)
      if (endTime < rangeStart || startTime > rangeEnd) continue
      const visibleStart = clamp(startTime, rangeStart, rangeEnd)
      const visibleEnd = clamp(endTime, rangeStart, rangeEnd)
      items.push({
        uid: task.uid,
        status,
        name: task.name,
        run_name: task.run_name,
        owner_username: task.owner_username,
        startTime,
        endTime,
        startPercent: ((visibleStart - rangeStart) / duration) * 100,
        widthPercent: ((visibleEnd - visibleStart) / duration) * 100,
      })
    }

    return { items, ticks }
  }, [effectiveNow, rangeMinutes, tasks])

  const counts = useMemo(() => {
    const result: Record<TimelineNodeStatus | 'all', number> = {
      all: timeline.items.length,
      [NodeRunStatusV2.PENDING]: 0,
      [NodeRunStatusV2.READY]: 0,
      [NodeRunStatusV2.QUEUED]: 0,
      [NodeRunStatusV2.RUNNING]: 0,
      [NodeRunStatusV2.SUCCEEDED]: 0,
      [NodeRunStatusV2.FAILED]: 0,
      [NodeRunStatusV2.CANCELLED]: 0,
    }

    for (const item of timeline.items) {
      result[item.status]++
    }
    return result
  }, [timeline.items])

  const visibleItems = useMemo(
    () =>
      selected.size === 0
        ? timeline.items
        : timeline.items.filter((item) => selected.has(item.status)),
    [selected, timeline.items],
  )

  return (
    <Card className='gap-0 overflow-hidden py-0 shadow-xs'>
      <TimelineHeader
        rangeMinutes={rangeMinutes}
        isRefreshing={isFetching && !isLoading}
        onRangeChange={handleRangeChange}
      />
      <TimelineStatusFilters
        counts={counts}
        selected={selected}
        visibleCount={visibleItems.length}
        onStatusChange={toggleStatus}
      />

      <CardContent className='px-0'>
        {isError && (
          <p role='alert' className='px-5 py-2 text-sm text-destructive'>
            {t('error')}
          </p>
        )}
        {data?.has_more && (
          <p className='px-5 py-2 text-xs text-muted-foreground'>
            {t('truncated', { count: data.data.length })}
          </p>
        )}
        {isLoading ? (
          <TimelineSkeleton />
        ) : isError && !data ? null : visibleItems.length === 0 ? (
          <TimelineEmptyState />
        ) : (
          <TimelineChart
            key={`${rangeMinutes}-${Array.from(selected).join()}`}
            items={visibleItems}
            ticks={timeline.ticks}
            rangeMinutes={rangeMinutes}
          />
        )}
      </CardContent>
    </Card>
  )
}

interface TimelineHeaderProps {
  rangeMinutes: RangeMinutes
  isRefreshing: boolean
  onRangeChange: (minutes: RangeMinutes) => void
}

function TimelineHeader({
  rangeMinutes,
  isRefreshing,
  onRangeChange,
}: TimelineHeaderProps) {
  const t = useTranslations('task')

  return (
    <CardHeader className='gap-4 px-5 py-5 sm:px-6'>
      <div className='flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between'>
        <div className='flex min-w-0 items-start gap-3'>
          <div className='flex size-9 shrink-0 items-center justify-center rounded-lg border bg-muted/50'>
            <CalendarRangeIcon className='size-4 text-muted-foreground' />
          </div>
          <div className='min-w-0 space-y-1'>
            <CardTitle className='flex items-center gap-2'>
              {t('timeline.title')}
              {isRefreshing ? (
                <Loader2Icon className='size-3.5 animate-spin text-muted-foreground' />
              ) : null}
            </CardTitle>
            <CardDescription>{t('timeline.description')}</CardDescription>
          </div>
        </div>

        <div className='flex items-center gap-2 overflow-x-auto pb-1 xl:pb-0'>
          <span className='shrink-0 text-xs font-medium text-muted-foreground'>
            {t('timeline.rangeLabel')}
          </span>
          <ButtonGroup className='shrink-0'>
            {RANGE_OPTIONS.map((option) => (
              <Button
                key={option.minutes}
                type='button'
                size='sm'
                variant={
                  rangeMinutes === option.minutes ? 'secondary' : 'outline'
                }
                aria-pressed={rangeMinutes === option.minutes}
                onClick={() => onRangeChange(option.minutes)}
              >
                {t(`timeline.${option.labelKey}`)}
              </Button>
            ))}
          </ButtonGroup>
        </div>
      </div>
    </CardHeader>
  )
}

interface TimelineStatusFiltersProps {
  counts: Record<TimelineNodeStatus | 'all', number>
  selected: ReadonlySet<TimelineNodeStatus>
  visibleCount: number
  onStatusChange: (status: StatusFilter) => void
}

function TimelineStatusFilters({
  counts,
  selected,
  visibleCount,
  onStatusChange,
}: TimelineStatusFiltersProps) {
  const t = useTranslations('task')

  return (
    <div className='flex items-center gap-2 overflow-x-auto border-y bg-muted/20 px-5 py-3 sm:px-6'>
      <button
        type='button'
        aria-pressed={selected.size === 0}
        onClick={() => onStatusChange('all')}
        className={cn(
          'shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
          selected.size === 0
            ? 'border-foreground/15 bg-foreground text-background'
            : 'bg-background text-muted-foreground hover:text-foreground',
        )}
      >
        {t('timeline.allStatuses')} · {counts.all}
      </button>
      {STATUS_OPTIONS.map((option) => (
        <button
          key={option.value}
          type='button'
          aria-pressed={selected.has(option.value)}
          onClick={() => onStatusChange(option.value)}
          className={cn(
            'flex shrink-0 items-center gap-2 rounded-full border bg-background px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground',
            selected.has(option.value) &&
              'border-foreground/50 bg-accent text-foreground shadow-xs',
          )}
        >
          <span
            className={cn(
              'size-1.5 rounded-full',
              statusToneClasses[option.tone].dot,
            )}
          />
          {t(`status.${option.labelKey}`)} · {counts[option.value]}
        </button>
      ))}
      <span className='ml-auto shrink-0 text-xs text-muted-foreground'>
        {t('timeline.showing', { visible: visibleCount, total: counts.all })}
      </span>
    </div>
  )
}

function TimelineEmptyState() {
  const t = useTranslations('task')

  return (
    <div className='flex h-64 flex-col items-center justify-center px-6 text-center'>
      <div className='mb-3 flex size-11 items-center justify-center rounded-full bg-muted'>
        <Clock3Icon className='size-5 text-muted-foreground' />
      </div>
      <p className='text-sm font-medium'>{t('timeline.empty')}</p>
      <p className='mt-1 max-w-sm text-xs text-muted-foreground'>
        {t('timeline.emptyHint')}
      </p>
    </div>
  )
}

interface TimelineTick {
  percent: number
  time: number
}

interface TimelineChartProps {
  items: TimelineItem[]
  ticks: TimelineTick[]
  rangeMinutes: RangeMinutes
}

function TimelineChart({ items, ticks, rangeMinutes }: TimelineChartProps) {
  const locale = useLocale()
  const t = useTranslations('task')
  const dateTimeFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      }),
    [locale],
  )
  const axisFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        month: rangeMinutes > 1440 ? 'numeric' : undefined,
        day: rangeMinutes > 1440 ? 'numeric' : undefined,
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }),
    [locale, rangeMinutes],
  )

  return (
    <div className='overflow-x-auto'>
      <div className='min-w-[920px]'>
        <div className='grid grid-cols-[280px_minmax(640px,1fr)] border-b bg-muted/10'>
          <div className='sticky left-0 z-20 flex h-14 items-end border-r bg-card px-5 pb-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground'>
            {t('timeline.taskColumn')}
          </div>
          <div className='relative h-14'>
            {ticks.map((tick, index) => (
              <div
                key={tick.time}
                className='absolute inset-y-0 border-l border-dashed border-border/70'
                style={{ left: `${tick.percent}%` }}
              >
                <span
                  className={cn(
                    'absolute bottom-3 whitespace-nowrap text-[11px] tabular-nums text-muted-foreground',
                    index === 0 && 'translate-x-2',
                    index > 0 && index < ticks.length - 1 && '-translate-x-1/2',
                    index === ticks.length - 1 &&
                      '-translate-x-[calc(100%+0.5rem)]',
                  )}
                >
                  {index === ticks.length - 1
                    ? t('timeline.now')
                    : axisFormatter.format(tick.time)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <TooltipProvider delayDuration={150}>
          <MonitorRows
            items={items}
            height={416}
            rowHeight={65}
            renderRow={(item) => (
              <TimelineRow
                item={item}
                ticks={ticks}
                dateTimeFormatter={dateTimeFormatter}
              />
            )}
          />
        </TooltipProvider>
      </div>
    </div>
  )
}

interface TimelineRowProps {
  dateTimeFormatter: Intl.DateTimeFormat
  item: TimelineItem
  ticks: TimelineTick[]
}

function TimelineRow({ item, ticks, dateTimeFormatter }: TimelineRowProps) {
  const t = useTranslations('task')
  const tone = statusToneClasses[RUN_STATUS_APPEARANCE[item.status].tone]
  const statusOption = STATUS_OPTIONS.find(
    (option) => option.value === item.status,
  )
  const duration = formatDurationSeconds(
    (item.endTime - item.startTime) / 1000,
    (key, values) => t(`duration.${key}`, values),
  )
  const startedAt = dateTimeFormatter.format(item.startTime)

  return (
    <div className='group/row grid grid-cols-[280px_minmax(640px,1fr)] border-b hover:bg-muted/20'>
      <div className='sticky left-0 z-10 flex h-[64px] min-w-0 items-center gap-3 border-r bg-card px-5 group-hover/row:bg-muted/20'>
        <RunStatusIcon status={item.status} className='size-4' />
        <div className='min-w-0'>
          <Link
            href={`/task/${item.uid}`}
            className='block truncate text-sm font-medium hover:underline'
          >
            {item.name}
          </Link>
          <p className='mt-0.5 truncate text-xs text-muted-foreground'>
            {item.run_name}
          </p>
        </div>
      </div>

      <div className='relative h-[64px] overflow-hidden'>
        {ticks.map((tick) => (
          <div
            key={tick.time}
            className='absolute inset-y-0 border-l border-dashed border-border/60'
            style={{ left: `${tick.percent}%` }}
          />
        ))}
        <div className='absolute inset-y-0 right-0 w-px bg-primary/70' />
        <Tooltip>
          <TooltipTrigger asChild>
            <Link
              href={`/task/${item.uid}`}
              aria-label={t('timeline.openTask', { name: item.name })}
              className={cn(
                'absolute top-[18px] flex h-7 min-w-2 items-center overflow-hidden rounded-md border px-2 text-[11px] font-medium shadow-xs transition-[filter,transform] hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                tone.badge,
              )}
              style={{
                left: `${Math.min(item.startPercent, 99.5)}%`,
                width: `max(${item.widthPercent}%, 10px)`,
                maxWidth: `${Math.max(0.5, 100 - item.startPercent)}%`,
              }}
            >
              {item.status === NodeRunStatusV2.RUNNING ? (
                <span className='absolute inset-0 animate-pulse bg-info/10 motion-reduce:animate-none' />
              ) : null}
              <span className='relative truncate'>{duration}</span>
            </Link>
          </TooltipTrigger>
          <TooltipContent
            side='top'
            sideOffset={8}
            className='w-72 border bg-popover p-3 text-popover-foreground shadow-xl'
          >
            <div className='space-y-2'>
              <div className='flex items-start justify-between gap-3'>
                <p className='font-medium leading-snug'>{item.name}</p>
                <span className='shrink-0 text-[10px] font-medium uppercase tracking-wide text-muted-foreground'>
                  {statusOption ? t(`status.${statusOption.labelKey}`) : null}
                </span>
              </div>
              <p className='truncate text-muted-foreground'>{item.run_name}</p>
              <dl className='grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-t pt-2 text-[11px]'>
                <dt className='text-muted-foreground'>
                  {t('timeline.startedAt')}
                </dt>
                <dd className='text-right tabular-nums'>{startedAt}</dd>
                <dt className='text-muted-foreground'>
                  {t('timeline.duration')}
                </dt>
                <dd className='text-right tabular-nums'>{duration}</dd>
                <dt className='text-muted-foreground'>
                  {t('timeline.ownerLabel')}
                </dt>
                <dd className='truncate text-right'>{item.owner_username}</dd>
              </dl>
            </div>
          </TooltipContent>
        </Tooltip>
      </div>
    </div>
  )
}

function TimelineSkeleton() {
  return (
    <div>
      <div className='grid h-14 grid-cols-[280px_1fr] border-b'>
        <div className='flex items-end border-r px-5 pb-3'>
          <Skeleton className='h-3 w-24' />
        </div>
        <div className='flex items-end justify-between px-4 pb-3'>
          {['tick-1', 'tick-2', 'tick-3', 'tick-4', 'tick-5'].map((key) => (
            <Skeleton key={key} className='h-3 w-10' />
          ))}
        </div>
      </div>
      {['row-1', 'row-2', 'row-3', 'row-4'].map((key, index) => (
        <div key={key} className='grid h-16 grid-cols-[280px_1fr] border-b'>
          <div className='flex items-center gap-3 border-r px-5'>
            <Skeleton className='size-4 rounded-full' />
            <div className='space-y-2'>
              <Skeleton className='h-3.5 w-32' />
              <Skeleton className='h-3 w-20' />
            </div>
          </div>
          <div className='flex items-center px-8'>
            <Skeleton
              className='h-7 rounded-md'
              style={{
                width: `${24 + index * 11}%`,
                marginLeft: `${index * 8}%`,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}
