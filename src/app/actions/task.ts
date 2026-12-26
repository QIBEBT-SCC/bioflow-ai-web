import { clientFetchV2 } from '@/lib/api-client'
import type { MonitorPublic } from '@/types/task'
import type { NodeRunV2 } from '@/types/workflow-v2'

/**
 * 获取单个任务详情
 */
export async function getTask(uid: string): Promise<NodeRunV2> {
  return await clientFetchV2<NodeRunV2>(`/node-runs/${uid}`)
}

/**
 * 获取任务监控日志
 */
export async function getTaskMonitor(uid: string): Promise<MonitorPublic[]> {
  return await clientFetchV2<MonitorPublic[]>(`/node-runs/${uid}/monitor`)
}

export interface TaskLogResponse {
  content: string
  offset: number
  start_offset?: number
  total_bytes?: number
  truncated?: boolean
}

/**
 * 获取任务日志
 */
export async function getTaskLog(
  uid: string,
  options?: { offset?: number; tailBytes?: number },
): Promise<TaskLogResponse> {
  const params: Record<string, string> = {}
  if (options?.offset !== undefined) params.offset = String(options.offset)
  if (options?.tailBytes !== undefined)
    params.tail_bytes = String(options.tailBytes)

  return await clientFetchV2<TaskLogResponse>(`/node-runs/${uid}/log`, {
    ...(Object.keys(params).length > 0 ? { params } : {}),
  })
}

export function getTaskLogDownloadUrl(uid: string): string {
  return `/api/v2/node-runs/${uid}/log?download=true`
}
