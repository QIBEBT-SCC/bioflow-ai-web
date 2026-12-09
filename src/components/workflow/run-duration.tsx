'use client'

import { cn } from 'cn'
import { useTranslations } from 'next-intl'
import { useSyncExternalStore } from 'react'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  formatDurationSeconds,
  getRunDurationMetrics,
} from '@/lib/run-duration'
import type { WorkflowRunV2 } from '@/types/workflow-v2'

let currentNowMs = Date.now()
const listeners = new Set<() => void>()
let intervalId: number | null = null

function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    currentNowMs = Date.now()
  }
  listeners.add(listener)
  if (intervalId === null && typeof window !== 'undefined') {
    intervalId = window.setInterval(() => {
      currentNowMs = Date.now()
      for (const callback of listeners) callback()
    }, 1000)
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0 && intervalId !== null) {
      window.clearInterval(intervalId)
      intervalId = null
    }
  }
}

const noopSubscribe = () => () => {}
const getSnapshot = () => currentNowMs
const getServerSnapshot = () => 0

export function useRunNowMs(isActive: boolean): number {
  return useSyncExternalStore(
    isActive ? subscribe : noopSubscribe,
    getSnapshot,
    getServerSnapshot,
  )
}

export function RunDurationDisplay({
  run,
  variant = 'cell',
  className,
}: {
  run: Pick<
    WorkflowRunV2,
    | 'start_time'
    | 'end_time'
    | 'settled'
    | 'reused_duration_seconds'
    | 'node_statistics'
  >
  variant?: 'cell' | 'inline'
  className?: string
}) {
  const durationT = useTranslations('task.duration')
  const t = useTranslations('workflowMonitor.duration')
  const isActive = !run.settled && Boolean(run.start_time) && !run.end_time
  const nowMs = useRunNowMs(isActive)
  const metrics = getRunDurationMetrics(run, nowMs)

  const formatDuration = (seconds: number | null) =>
    formatDurationSeconds(seconds, (key, values) => durationT(key, values))

  const totalText = formatDuration(metrics.totalSeconds)
  if (!metrics.hasSplit) {
    return (
      <span
        className={cn('text-sm tabular-nums text-muted-foreground', className)}
      >
        {totalText}
      </span>
    )
  }

  const currentText = formatDuration(metrics.currentSeconds)
  const reusedText = formatDuration(metrics.reusedSeconds)
  const primaryLabel = metrics.isActive
    ? t('current', { duration: currentText })
    : t('cumulative', { duration: totalText })
  const secondaryLabel = metrics.isActive
    ? t('cumulative', { duration: totalText })
    : t('current', { duration: currentText })

  const trigger =
    variant === 'inline' ? (
      <div
        className={cn(
          'inline-flex items-center gap-1.5 text-sm tabular-nums text-muted-foreground',
          className,
        )}
      >
        <span className='font-medium text-foreground'>{primaryLabel}</span>
        <span aria-hidden='true'>·</span>
        <span>{secondaryLabel}</span>
      </div>
    ) : (
      <div className={cn('space-y-0.5 tabular-nums', className)}>
        <div className='text-sm font-medium text-foreground'>
          {primaryLabel}
        </div>
        <div className='text-xs text-muted-foreground'>{secondaryLabel}</div>
      </div>
    )

  return (
    <Tooltip>
      <TooltipTrigger asChild>{trigger}</TooltipTrigger>
      <TooltipContent className='space-y-0.5 text-xs tabular-nums'>
        <div>{t('tooltipCumulative', { duration: totalText })}</div>
        <div>{t('tooltipCurrent', { duration: currentText })}</div>
        <div>
          {metrics.allReused
            ? t('tooltipAllReused', {
                duration: reusedText,
                total: metrics.totalCount,
              })
            : t('tooltipReused', {
                duration: reusedText,
                reused: metrics.reusedCount,
                total: metrics.totalCount,
              })}
        </div>
      </TooltipContent>
    </Tooltip>
  )
}
