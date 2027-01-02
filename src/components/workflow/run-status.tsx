import { cn } from 'cn'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { Badge } from '@/components/ui/badge'
import {
  RUN_STATUS_APPEARANCE,
  type RunStatus,
  statusToneClasses,
} from '@/lib/status'
import type { NodeRunStatisticsV2 } from '@/types/workflow-v2'

export function NodeProgressLabel({ stats }: { stats: NodeRunStatisticsV2 }) {
  const t = useTranslations('workflowMonitor.table')
  return stats.skipped ? (
    t('branchCounts', { succeeded: stats.succeeded, skipped: stats.skipped })
  ) : (
    <>
      {stats.succeeded}/{stats.total}
    </>
  )
}

export function RunStatusIcon({
  status,
  className,
}: {
  status: RunStatus
  className?: string
}) {
  const appearance = RUN_STATUS_APPEARANCE[status]
  const Icon = appearance.icon
  return (
    <Icon
      className={cn(
        'size-3.5 shrink-0',
        statusToneClasses[appearance.tone].text,
        (status === 'running' ||
          status === 'failing' ||
          status === 'cancelling') &&
          'animate-spin motion-reduce:animate-none',
        className,
      )}
    />
  )
}

export function RunStatusBadge({
  status,
  label,
  className,
}: {
  status: RunStatus
  label: ReactNode
  className?: string
}) {
  const appearance = RUN_STATUS_APPEARANCE[status]
  return (
    <Badge
      variant='outline'
      className={cn(
        'gap-1',
        statusToneClasses[appearance.tone].badge,
        className,
      )}
    >
      <RunStatusIcon status={status} className='size-3 text-current' />
      {label}
    </Badge>
  )
}
