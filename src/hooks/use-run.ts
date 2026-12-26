import {
  type Query,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useEffect } from 'react'
import { cancelRun, getRun, getRunFiles } from '@/app/actions/run'
import { invalidateAndBroadcast } from '@/lib/cache-sync'
import {
  downstreamQueryKeys,
  monitorQueryKeys,
  nodeRunQueryKeys,
  projectQueryKeys,
  runQueryKeys,
} from '@/lib/query-keys'
import { applyRunPatch } from '@/lib/run-patch'
import type { RunFileNode } from '@/types/run'

import type { WorkflowRunPatchV2, WorkflowRunV2 } from '@/types/workflow-v2'

const V2_API_URL = '/api/v2'

// ============================================
// Run Instance Query Hooks (运行实例查询)
// ============================================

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
  const hasInitial = Boolean(initialRun)
  const isSettled = Boolean(initialRun?.settled)
  const initialGeneration = initialRun?.generation

  useEffect(() => {
    if (!uid || !hasInitial || isSettled || initialGeneration === undefined)
      return

    const refresh = () =>
      void queryClient.invalidateQueries({ queryKey: runQueryKeys.detail(uid) })
    if (typeof EventSource === 'undefined') {
      const timer = window.setInterval(refresh, 5000)
      return () => window.clearInterval(timer)
    }
    const source = new EventSource(`${V2_API_URL}/runs/${uid}/stream`, {
      withCredentials: true,
    })

    let fallback: number | undefined
    source.onerror = () => {
      fallback ??= window.setInterval(refresh, 5000)
    }
    source.onopen = () => {
      window.clearInterval(fallback)
      fallback = undefined
    }

    const finalizeSettled = (projectId: number | null) => {
      source.close()
      const keys: (readonly unknown[])[] = [monitorQueryKeys.all]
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
        if (patch.generation !== initialGeneration) {
          source.close()
          refresh()
          return
        }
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

    return () => {
      source.close()
      window.clearInterval(fallback)
    }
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
        monitorQueryKeys.all,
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
