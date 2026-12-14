import {
  type Query,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useEffect, useRef } from 'react'
import { toast } from 'sonner'
import {
  cancelRun,
  getRun,
  getRunCount,
  getRunFiles,
  getRunStats,
  getRuns,
  newRunInstance,
} from '@/app/actions/run'
import { invalidateAndBroadcast } from '@/lib/cache-sync'
import {
  downstreamQueryKeys,
  nodeRunQueryKeys,
  projectQueryKeys,
  runQueryKeys,
} from '@/lib/query-keys'
import type { RunFileNode } from '@/types/run'
import type { WorkflowDefinition } from '@/types/workflow'
import type {
  PaginatedWorkflowRunsV2,
  WorkflowRunStatisticsV2,
  WorkflowRunV2,
} from '@/types/workflow-v2'

const V2_API_URL = '/api/v2'

// ============================================
// Run Instance Query Hooks (运行实例查询)
// ============================================

/**
 * 创建运行实例
 */
export const useNewRunInstance = () => {
  const t = useTranslations('Toast.run')
  const tUnknown = useTranslations('Toast')
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      workflow,
      template_name,
    }: {
      workflow: WorkflowDefinition
      template_name?: string
    }) => newRunInstance(workflow, template_name),
    onSuccess: () => {
      toast.success(t('submitSuccess'))
      // 刷新运行实例列表
      void invalidateAndBroadcast(queryClient, [
        runQueryKeys.all,
        runQueryKeys.count(),
        runQueryKeys.stats(),
      ])
    },
    onError: (error: Error) => {
      toast.error(
        t('submitFailed', {
          message: error.message || tUnknown('unknownError'),
        }),
      )
    },
  })
}

/**
 * 获取运行实例列表（分页）
 */
export const useRuns = (
  offset: number = 0,
  limit: number = 20,
  refetchInterval?:
    | number
    | false
    | ((query: Query<PaginatedWorkflowRunsV2>) => number | false | undefined),
) => {
  return useQuery<PaginatedWorkflowRunsV2>({
    queryKey: runQueryKeys.list(offset, limit),
    queryFn: () => getRuns(offset, limit),
    staleTime: 30 * 1000, // 30秒缓存，运行状态变化较快
    refetchOnWindowFocus: true,
    refetchInterval,
  })
}

/**
 * 获取运行实例总数
 */
export const useRunCount = (
  refetchInterval?:
    | number
    | false
    | ((query: Query<number>) => number | false | undefined),
) => {
  return useQuery<number>({
    queryKey: runQueryKeys.count(),
    queryFn: () => getRunCount(),
    staleTime: 30 * 1000,
    refetchOnWindowFocus: true,
    refetchInterval,
  })
}

/**
 * 获取运行实例统计信息
 */
export const useRunStats = (
  refetchInterval?:
    | number
    | false
    | ((query: Query<WorkflowRunStatisticsV2>) => number | false | undefined),
) => {
  return useQuery<WorkflowRunStatisticsV2>({
    queryKey: runQueryKeys.stats(),
    queryFn: () => getRunStats(),
    staleTime: 30 * 1000,
    refetchOnWindowFocus: true,
    refetchInterval,
  })
}

/**
 * 获取单个运行实例详情
 */
export const useRun = (
  uid: string,
  refetchInterval?:
    | number
    | false
    | ((query: Query<WorkflowRunV2>) => number | false | undefined),
) => {
  return useQuery<WorkflowRunV2>({
    queryKey: runQueryKeys.detail(uid),
    queryFn: () => getRun(uid),
    enabled: !!uid,
    staleTime: 30 * 1000,
    refetchOnWindowFocus: true,
    refetchInterval,
  })
}

/**
 * 获取单个运行实例详情（SSE 实时推送版）
 * - settled=true：仅发一次 GET 请求
 * - settled=false：GET 获取初始状态后建立 SSE，FAILED 时也继续到全部独立分支收敛
 */
export const useRunStream = (uid: string) => {
  const queryClient = useQueryClient()
  const { data: initialRun } = useRun(uid)
  const lastRawRef = useRef<string | null>(null)
  const hasInitial = Boolean(initialRun)
  const isSettled = Boolean(initialRun?.settled)
  const initialGeneration = initialRun?.generation

  useEffect(() => {
    if (!uid || !hasInitial || isSettled || initialGeneration === undefined)
      return
    lastRawRef.current = null

    const source = new EventSource(`${V2_API_URL}/runs/${uid}/stream`, {
      withCredentials: true,
    })
    source.onmessage = (event) => {
      if (event.data === lastRawRef.current) return
      try {
        const run = JSON.parse(event.data) as WorkflowRunV2
        lastRawRef.current = event.data
        queryClient.setQueryData(runQueryKeys.detail(uid), run)
        if (run.settled) {
          source.close()
          const keys: (readonly unknown[])[] = [
            runQueryKeys.all,
            runQueryKeys.count(),
            runQueryKeys.stats(),
          ]
          if (run.project_id !== null) {
            keys.push(
              projectQueryKeys.runsAll(String(run.project_id)),
              projectQueryKeys.runStats(String(run.project_id)),
              downstreamQueryKeys.availableInputs(run.project_id),
            )
          }
          void invalidateAndBroadcast(queryClient, keys)
        }
      } catch {}
    }
    return () => source.close()
  }, [uid, hasInitial, isSettled, initialGeneration, queryClient])

  return initialRun ?? null
}

/**
 * 取消单个顶层工作流运行实例
 */
export const useCancelRun = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (runUid: string) => cancelRun(runUid),
    onSuccess: async (updatedRun, runUid) => {
      queryClient.setQueryData(runQueryKeys.detail(runUid), updatedRun)
      await invalidateAndBroadcast(queryClient, [
        runQueryKeys.all,
        runQueryKeys.count(),
        runQueryKeys.stats(),
        nodeRunQueryKeys.all,
        runQueryKeys.foreachItemsAll,
        projectQueryKeys.all,
      ])
    },
  })
}

/**
 * 获取运行实例输出文件树
 */
export const useRunFiles = (runUid: string, generation?: number) => {
  return useQuery<RunFileNode[]>({
    queryKey: runQueryKeys.files(runUid, generation),
    queryFn: () => getRunFiles(runUid),
    enabled: !!runUid && generation !== undefined,
    staleTime: 60 * 1000,
  })
}
