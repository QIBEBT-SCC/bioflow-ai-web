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
  getRunFiles,
  getRunStats,
  newRunInstance,
} from '@/app/actions/run'
import { invalidateAndBroadcast } from '@/lib/cache-sync'
import {
  downstreamQueryKeys,
  nodeRunQueryKeys,
  projectQueryKeys,
  runQueryKeys,
} from '@/lib/query-keys'
import { applyRunPatch } from '@/lib/run-patch'
import type { RunFileNode } from '@/types/run'
import type { WorkflowDefinition } from '@/types/workflow'
import type {
  WorkflowRunPatchV2,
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

    const source = new EventSource(
      `${V2_API_URL}/runs/${uid}/stream?mode=delta`,
      {
        withCredentials: true,
      },
    )

    const finalizeSettled = (projectId: number | null) => {
      source.close()
      const keys: (readonly unknown[])[] = [
        runQueryKeys.all,
        runQueryKeys.stats(),
      ]
      if (projectId !== null) {
        keys.push(
          projectQueryKeys.runsAll(String(projectId)),
          downstreamQueryKeys.availableInputs(projectId),
        )
      }
      void invalidateAndBroadcast(queryClient, keys)
    }

    source.addEventListener('run_patch', (event) => {
      try {
        const patch = JSON.parse(
          (event as MessageEvent<string>).data,
        ) as WorkflowRunPatchV2
        queryClient.setQueryData<WorkflowRunV2>(
          runQueryKeys.detail(uid),
          (prev) => (prev ? applyRunPatch(prev, patch) : prev),
        )
        if (patch.settled) {
          const currentProjectId =
            queryClient.getQueryData<WorkflowRunV2>(runQueryKeys.detail(uid))
              ?.project_id ?? null
          finalizeSettled(currentProjectId)
        }
      } catch {}
    })

    source.addEventListener('generation_changed', () => {
      source.close()
      void invalidateAndBroadcast(queryClient, [runQueryKeys.detail(uid)])
    })

    source.onmessage = (event) => {
      if (event.data === lastRawRef.current) return
      try {
        const run = JSON.parse(event.data) as WorkflowRunV2
        lastRawRef.current = event.data
        queryClient.setQueryData(runQueryKeys.detail(uid), run)
        if (run.settled) {
          finalizeSettled(run.project_id)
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
