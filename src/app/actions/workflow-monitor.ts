import { clientFetchV2 } from '@/lib/api-client'
import type {
  NodeRunRecordV2,
  PaginatedWorkflowRunsV2,
  WorkflowRunStatisticsV2,
  WorkflowRunStatusV2,
} from '@/types/workflow-v2'

export async function getWorkflowMonitorRuns(
  offset: number,
  limit: number,
  status?: WorkflowRunStatusV2,
): Promise<PaginatedWorkflowRunsV2> {
  const params: Record<string, string> = {
    offset: String(offset),
    limit: String(limit),
  }
  if (status) params.status = status
  return await clientFetchV2<PaginatedWorkflowRunsV2>('/runs', { params })
}

export type TimelineTask = Pick<
  NodeRunRecordV2,
  | 'uid'
  | 'name'
  | 'run_name'
  | 'owner_username'
  | 'status'
  | 'create_time'
  | 'start_time'
  | 'end_time'
>

export const HISTORY_LIMIT = 1000
export interface TimelineSnapshot {
  data: TimelineTask[]
  has_more: boolean
}

export function getTimeline(minutes: number) {
  return clientFetchV2<TimelineSnapshot>('/node-runs/timeline', {
    params: {
      minutes: String(minutes),
      limit: String(HISTORY_LIMIT),
      include_active: 'true',
    },
  })
}

export function getRunStats() {
  return clientFetchV2<WorkflowRunStatisticsV2>('/runs/statistics')
}

export function getRunTasks(runUid: string) {
  return clientFetchV2<NodeRunRecordV2[]>(`/runs/${runUid}/node-runs`)
}
