import type { WorkflowRunV2 } from '@/types/workflow-v2'

export type DurationFormatKey = 'seconds' | 'minutesSeconds' | 'hoursMinutes'

export interface RunDurationMetrics {
  currentSeconds: number | null
  reusedSeconds: number
  totalSeconds: number | null
  reusedCount: number
  totalCount: number
  allReused: boolean
  hasSplit: boolean
  isActive: boolean
}

export function getRunDurationMetrics(
  run: Pick<
    WorkflowRunV2,
    | 'start_time'
    | 'end_time'
    | 'settled'
    | 'reused_duration_seconds'
    | 'node_statistics'
  >,
  nowMs: number,
): RunDurationMetrics {
  const reusedSeconds = Math.max(0, run.reused_duration_seconds ?? 0)
  const startMs = run.start_time ? Date.parse(run.start_time) : Number.NaN
  const endMs = run.end_time ? Date.parse(run.end_time) : nowMs
  const currentSeconds =
    Number.isFinite(startMs) && Number.isFinite(endMs)
      ? Math.max(0, (endMs - startMs) / 1000)
      : null
  const totalSeconds =
    currentSeconds !== null
      ? currentSeconds + reusedSeconds
      : reusedSeconds > 0
        ? reusedSeconds
        : null
  const reusedCount = run.node_statistics?.reused ?? 0
  const totalCount = run.node_statistics?.total ?? 0
  const allReused =
    reusedCount > 0 &&
    totalCount > 0 &&
    reusedCount === totalCount &&
    run.settled
  const hasSplit = Math.floor(reusedSeconds) > 0 || allReused
  const isActive = !run.settled && Boolean(run.start_time) && !run.end_time

  return {
    currentSeconds,
    reusedSeconds,
    totalSeconds,
    reusedCount,
    totalCount,
    allReused,
    hasSplit,
    isActive,
  }
}

export function formatDurationSeconds(
  seconds: number | null,
  format: (key: DurationFormatKey, values: Record<string, number>) => string,
): string {
  if (seconds === null || !Number.isFinite(seconds)) return '-'
  const whole = Math.max(0, Math.floor(seconds))
  if (whole < 60) return format('seconds', { seconds: whole })
  if (whole < 3600) {
    return format('minutesSeconds', {
      minutes: Math.floor(whole / 60),
      seconds: whole % 60,
    })
  }
  return format('hoursMinutes', {
    hours: Math.floor(whole / 3600),
    minutes: Math.floor((whole % 3600) / 60),
  })
}
