'use client'

import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import {
  getRecentTasks,
  getRunTasks,
  getTask,
  getTaskLog,
  getTaskMonitor,
} from '@/app/actions/task'
import { nodeRunQueryKeys } from '@/lib/query-keys'
import type { MonitorPublic } from '@/types/task'
import {
  type NodeRunRecordV2,
  NodeRunStatusV2,
  type NodeRunV2,
} from '@/types/workflow-v2'

const TERMINAL_NODE_RUN_STATUSES = new Set<NodeRunStatusV2>([
  NodeRunStatusV2.SUCCEEDED,
  NodeRunStatusV2.FAILED,
  NodeRunStatusV2.BLOCKED,
  NodeRunStatusV2.CANCELLED,
])

// ============================================
// Query Hooks (数据查询)
// ============================================

/**
 * 获取最近N小时的任务
 */
export const useRecentTasks = (
  hours: number,
  refetchInterval: number | false = 30 * 1000,
) => {
  return useQuery<NodeRunRecordV2[]>({
    queryKey: nodeRunQueryKeys.recent(hours),
    queryFn: () => getRecentTasks(hours),
    refetchInterval,
  })
}

/**
 * 获取一个工作流运行当前代的任务
 */
export const useRunTasks = (
  runUid: string,
  enabled: boolean,
  refetchInterval?: number | false,
) => {
  return useQuery<NodeRunRecordV2[]>({
    queryKey: nodeRunQueryKeys.byRun(runUid),
    queryFn: () => getRunTasks(runUid),
    enabled: enabled && !!runUid,
    refetchInterval,
  })
}

/**
 * 获取单个任务详情
 */
export const useTask = (uid: string) => {
  return useQuery<NodeRunV2>({
    queryKey: nodeRunQueryKeys.detail(uid),
    queryFn: () => getTask(uid),
    enabled: !!uid,
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status && TERMINAL_NODE_RUN_STATUSES.has(status) ? false : 3_000
    },
  })
}

/**
 * 获取任务监控日志
 */
export const useTaskMonitor = (uid: string, isRunning = false) => {
  return useQuery<MonitorPublic[]>({
    queryKey: nodeRunQueryKeys.monitor(uid),
    queryFn: () => getTaskMonitor(uid),
    enabled: !!uid,
    refetchInterval: isRunning ? 30 * 1000 : false,
  })
}

/**
 * 获取任务日志
 */
export const useTaskLog = (uid: string, refetchInterval?: number | false) => {
  return useQuery<{ content: string; offset: number }>({
    queryKey: nodeRunQueryKeys.log(uid),
    queryFn: () => getTaskLog(uid),
    enabled: !!uid,
    staleTime: 5 * 60 * 1000,
    refetchInterval,
  })
}

export function useNodeRunLogStream(
  uid: string,
  isRunning: boolean,
  enabled = true,
) {
  const {
    data: initial,
    isLoading,
    error,
  } = useQuery({
    queryKey: nodeRunQueryKeys.log(uid),
    queryFn: () => getTaskLog(uid),
    enabled: enabled && !!uid,
    staleTime: 5_000,
    refetchOnWindowFocus: !isRunning,
  })
  const [streamed, setStreamed] = useState<{
    uid: string
    content: string
  } | null>(null)
  const initialContentRef = useRef('')
  initialContentRef.current = initial?.content ?? ''
  const initialOffset = initial?.offset

  useEffect(() => {
    if (!enabled || !uid || !isRunning || initialOffset === undefined) return
    let hasOpenedOnce = false
    const source = new EventSource(
      `/api/v2/node-runs/${uid}/log/stream?offset=${initialOffset}`,
      { withCredentials: true },
    )
    source.onopen = () => {
      if (hasOpenedOnce) {
        setStreamed({ uid, content: initialContentRef.current })
      }
      hasOpenedOnce = true
    }
    source.onmessage = (event) => {
      try {
        const chunk = (JSON.parse(event.data) as { content: string }).content
        setStreamed((current) => ({
          uid,
          content:
            (current?.uid === uid
              ? current.content
              : initialContentRef.current) + chunk,
        }))
      } catch {}
    }
    return () => source.close()
  }, [uid, isRunning, enabled, initialOffset])

  const content = !enabled
    ? null
    : streamed?.uid === uid
      ? streamed.content
      : (initial?.content ?? null)

  return {
    content,
    isLoading: enabled && Boolean(uid) ? isLoading : false,
    error:
      error instanceof Error ? error : error ? new Error(String(error)) : null,
    truncated: false,
  }
}
