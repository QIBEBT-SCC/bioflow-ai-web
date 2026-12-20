'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import {
  deleteWorkflow,
  getWorkflow,
  getWorkflows,
  saveWorkflow,
  searchSubgraphs,
  updateWorkflow,
} from '@/app/actions/workflow'
import { invalidateAndBroadcast } from '@/lib/cache-sync'
import {
  libraryQueryKeys,
  projectQueryKeys,
  workflowQueryKeys,
} from '@/lib/query-keys'
import type {
  ExecutionScope,
  PaginatedWorkflows,
  SimpleWorkflowInfo,
  Workflow,
  WorkflowDefinition,
  WorkflowType,
} from '@/types/workflow'

// ============================================
// Query Hooks (数据查询)
// ============================================

/**
 * 获取workflow列表（分页）
 */
export const useWorkflows = (
  offset: number = 0,
  limit: number = 8,
  wfType?: WorkflowType,
  query: string = '',
  enabled: boolean = true,
) => {
  return useQuery<PaginatedWorkflows>({
    queryKey: workflowQueryKeys.list(offset, limit, wfType, query),
    queryFn: () => getWorkflows(offset, limit, wfType, query),
    enabled,
    staleTime: 5 * 60 * 1000, // 5分钟缓存
  })
}

export const useSearchSubgraphs = (query: string, limit: number = 20) => {
  const normalizedQuery = query.trim()
  return useQuery<SimpleWorkflowInfo[]>({
    queryKey: workflowQueryKeys.search(normalizedQuery, limit),
    queryFn: () => searchSubgraphs(normalizedQuery, limit),
    enabled: normalizedQuery.length > 0,
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * 获取单个workflow详情
 */
export const useWorkflow = (uid: string, projectId?: string) => {
  return useQuery({
    queryKey: projectId
      ? projectQueryKeys.workflow(projectId, uid)
      : workflowQueryKeys.detail(uid),
    queryFn: () => getWorkflow(uid, projectId),
    refetchOnMount: 'always',
    enabled: !!uid, // 只有uid存在时才查询
    staleTime: 5 * 60 * 1000,
  })
}

// ============================================
// Mutation Hooks (数据变更)
// ============================================

/**
 * 保存新workflow
 */
export const useSaveWorkflow = (projectId?: string) => {
  const t = useTranslations('Toast.workflow')
  const tUnknown = useTranslations('Toast')
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (workflow: Workflow) => saveWorkflow(workflow, projectId),
    onSuccess: () => {
      toast.success(t('saveSuccess'))
      if (projectId) {
        void invalidateAndBroadcast(queryClient, [
          projectQueryKeys.workflowsAll(projectId),
        ])
        return
      }
      void invalidateAndBroadcast(queryClient, [
        workflowQueryKeys.all,
        libraryQueryKeys.all,
      ])
    },
    onError: (error: Error) => {
      toast.error(
        t('saveFailed', { message: error.message || tUnknown('unknownError') }),
      )
    },
  })
}

/**
 * 更新workflow
 */
export const useUpdateWorkflow = (projectId?: string) => {
  const t = useTranslations('Toast.workflow')
  const tUnknown = useTranslations('Toast')
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      uid,
      data,
    }: {
      uid: string
      data: {
        enabled?: boolean
        revision?: number
        name?: string
        description?: string
        public?: boolean
        workflow?: WorkflowDefinition
        execution_scope?: ExecutionScope
      }
    }) => updateWorkflow(uid, data, projectId),
    onSuccess: (_, { uid }) => {
      toast.success(t('updateSuccess'))
      if (projectId) {
        void invalidateAndBroadcast(queryClient, [
          projectQueryKeys.workflowsAll(projectId),
        ])
        return
      }
      void invalidateAndBroadcast(queryClient, [
        workflowQueryKeys.detail(uid),
        workflowQueryKeys.all,
        libraryQueryKeys.all,
      ])
    },
    onError: (error: Error) => {
      toast.error(
        t('updateFailed', {
          message: error.message || tUnknown('unknownError'),
        }),
      )
    },
  })
}

/**
 * 删除workflow
 */
export const useDeleteWorkflow = () => {
  const t = useTranslations('Toast.workflow')
  const tUnknown = useTranslations('Toast')
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (uid: string) => deleteWorkflow(uid),
    onSuccess: (_, uid) => {
      queryClient.removeQueries({ queryKey: workflowQueryKeys.detail(uid) })
      toast.success(t('deleteSuccess'))
      void invalidateAndBroadcast(queryClient, [
        workflowQueryKeys.all,
        libraryQueryKeys.all,
      ])
    },
    onError: (error: Error) => {
      toast.error(
        t('deleteFailed', {
          message: error.message || tUnknown('unknownError'),
        }),
      )
    },
  })
}
