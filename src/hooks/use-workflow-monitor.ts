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
) {
  return useQuery<PaginatedWorkflowRunsV2>({
    refetchOnReconnect: false,
    queryKey: monitorQueryKeys.runs(offset, limit, status),
    queryFn: () => getWorkflowMonitorRuns(offset, limit, status),
  })
}

export function useRunStats() {
  return useQuery({
    refetchOnReconnect: false,
    queryKey: monitorQueryKeys.stats,
    queryFn: getRunStats,
  })
}

export function useTimeline(minutes: number) {
  return useQuery({
    refetchOnReconnect: false,
    queryKey: monitorQueryKeys.timeline(minutes),
    queryFn: () => getTimeline(minutes),
  })
}

export function useRunTasks(uid: string, generation: number, settled: boolean) {
  return useQuery({
    refetchOnReconnect: false,
    // Switching to the settled key fetches the final snapshot even if the live query is fresh.
    queryKey: monitorQueryKeys.tasks(uid, generation, settled),
    queryFn: () => getRunTasks(uid),
  })
}
