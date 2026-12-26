'use client'

import { useQuery } from '@tanstack/react-query'
import {
  getRunStats,
  getRunTasks,
  getTimeline,
  getWorkflowMonitorRuns,
} from '@/app/actions/workflow-monitor'
import { monitorQueryKeys } from '@/lib/query-keys'
import type {
  PaginatedWorkflowRunsV2,
  WorkflowRunStatusV2,
} from '@/types/workflow-v2'

export function useWorkflowMonitorRuns(
  offset: number,
  limit: number,
  status?: WorkflowRunStatusV2,
  refetchInterval?: number | false,
) {
  return useQuery<PaginatedWorkflowRunsV2>({
    queryKey: monitorQueryKeys.runs(offset, limit, status),
    queryFn: () => getWorkflowMonitorRuns(offset, limit, status),
    refetchOnWindowFocus: true,
    refetchInterval,
  })
}

export function useRunStats(refetchInterval: number | false) {
  return useQuery({
    queryKey: monitorQueryKeys.stats,
    queryFn: getRunStats,
    refetchOnWindowFocus: true,
    refetchInterval,
  })
}

export function useTimeline(minutes: number, refetchInterval?: number | false) {
  return useQuery({
    queryKey: monitorQueryKeys.timeline(minutes),
    queryFn: () => getTimeline(minutes),
    refetchInterval,
  })
}

export function useRunTasks(
  uid: string,
  generation: number,
  settled: boolean,
  refetchInterval?: number | false,
) {
  return useQuery({
    // Switching to the settled key fetches the final snapshot even if the live query is fresh.
    queryKey: monitorQueryKeys.tasks(uid, generation, settled),
    queryFn: () => getRunTasks(uid),
    refetchInterval: settled ? false : refetchInterval,
  })
}
