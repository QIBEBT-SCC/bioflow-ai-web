'use client'

import {
  type Query,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import {
  addWorkflowToProject,
  cancelProjectWorkflowRuns,
  downloadWorkflowPackage,
  getProjectRun,
  getProjectRunCount,
  getProjectRunStats,
  getProjectRuns,
  getProjectWorkflows,
  removeWorkflowFromProject,
  resetProjectWorkflowRuns,
  runWorkflow,
} from '@/app/actions/project-workflow'
import type {
  AddWorkflowRequest,
  ProjectWorkflow,
  WorkflowRunCancelResult,
  WorkflowRunResult,
} from '@/types/project-workflow'
import type {
  ProjectWorkflowRunRequestV2,
  WorkflowRunStatisticsV2,
  WorkflowRunSummaryV2,
  WorkflowRunV2,
} from '@/types/workflow-v2'

// ============================================
// Query Hooks (数据查询)
// ============================================

export function useProjectWorkflows(
  projectId: string,
  offset: number = 0,
  limit: number = 20,
  refetchInterval?:
    | number
    | false
    | ((query: Query<ProjectWorkflow[]>) => number | false | undefined),
) {
  return useQuery<ProjectWorkflow[]>({
    queryKey: ['projects', projectId, 'workflows', offset, limit],
    queryFn: () => getProjectWorkflows(projectId, offset, limit),
    enabled: !!projectId,
    staleTime: 30 * 1000,
    refetchInterval,
  })
}

export function useProjectRuns(
  projectId: string,
  offset: number = 0,
  limit: number = 100,
  refetchInterval?: number | false,
  workflowUid?: string,
) {
  return useQuery<WorkflowRunSummaryV2[]>({
    queryKey: [
      'projects',
      projectId,
      'runs',
      workflowUid ?? null,
      offset,
      limit,
    ],
    queryFn: async () => {
      const page = await getProjectRuns(projectId, offset, limit, workflowUid)
      return page.data
    },
    enabled: !!projectId,
    staleTime: 30 * 1000,
    refetchInterval,
  })
}

export function useProjectRunCount(projectId: string) {
  return useQuery<number>({
    queryKey: ['projects', projectId, 'runs', 'count'],
    queryFn: () => getProjectRunCount(projectId),
    enabled: !!projectId,
    staleTime: 30 * 1000,
  })
}

export function useProjectRunStats(projectId: string) {
  return useQuery<WorkflowRunStatisticsV2>({
    queryKey: ['projects', projectId, 'runs', 'stats'],
    queryFn: () => getProjectRunStats(projectId),
    enabled: !!projectId,
    staleTime: 30 * 1000,
  })
}

export function useProjectRun(projectId: string, runUid: string) {
  return useQuery<WorkflowRunV2>({
    queryKey: ['projects', projectId, 'runs', runUid],
    queryFn: () => getProjectRun(projectId, runUid),
    enabled: !!projectId && !!runUid,
    staleTime: 30 * 1000,
  })
}

// ============================================
// Mutation Hooks (数据变更)
// ============================================

export function useAddWorkflowToProject() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      projectId,
      data,
    }: {
      projectId: string
      data: AddWorkflowRequest
    }) => addWorkflowToProject(projectId, data),
    onSuccess: (_, { projectId }) => {
      queryClient.invalidateQueries({
        queryKey: ['projects', projectId, 'workflows'],
      })
    },
  })
}

export function useRemoveWorkflowFromProject() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      projectId,
      workflowUid,
    }: {
      projectId: string
      workflowUid: string
    }) => removeWorkflowFromProject(projectId, workflowUid),
    onSuccess: (_, { projectId }) => {
      queryClient.invalidateQueries({
        queryKey: ['projects', projectId, 'workflows'],
      })
    },
  })
}

export function useResetProjectWorkflowRuns() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      projectId,
      workflowUid,
    }: {
      projectId: string
      workflowUid: string
    }) => resetProjectWorkflowRuns(projectId, workflowUid),
    onSuccess: async (_, { projectId }) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['projects', projectId, 'runs'],
        }),
        queryClient.invalidateQueries({ queryKey: ['runs'] }),
        queryClient.invalidateQueries({ queryKey: ['runCount'] }),
        queryClient.invalidateQueries({ queryKey: ['runStats'] }),
        queryClient.invalidateQueries({ queryKey: ['node-runs'] }),
        queryClient.invalidateQueries({ queryKey: ['samples', projectId] }),
        queryClient.invalidateQueries({
          queryKey: ['projectFileMappings', projectId],
        }),
      ])
    },
  })
}

export function useDownloadWorkflowPackage() {
  const t = useTranslations('Toast.workflowPackage')
  return useMutation({
    mutationFn: ({
      projectId,
      workflowUid,
    }: {
      projectId: string
      workflowUid: string
    }) => downloadWorkflowPackage(projectId, workflowUid),
    onSuccess: ({ blob, filename }) => {
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      toast.success(t('downloadSuccess'))
    },
    onError: () => {
      toast.error(t('downloadFailed'))
    },
  })
}

export function useRunWorkflow() {
  const queryClient = useQueryClient()
  return useMutation<
    WorkflowRunResult,
    Error,
    {
      projectId: string
      workflowUid: string
      data: ProjectWorkflowRunRequestV2
    }
  >({
    mutationFn: ({ projectId, workflowUid, data }) =>
      runWorkflow(projectId, workflowUid, data),
    onSuccess: (_, { projectId }) => {
      queryClient.invalidateQueries({
        queryKey: ['projects', projectId, 'runs'],
      })
      queryClient.invalidateQueries({
        queryKey: ['projects', projectId, 'runs', 'stats'],
      })
      queryClient.invalidateQueries({
        queryKey: ['projects', projectId, 'workflows'],
      })
    },
  })
}

export function useCancelProjectWorkflowRuns() {
  const queryClient = useQueryClient()
  return useMutation<
    WorkflowRunCancelResult,
    Error,
    {
      projectId: string
      workflowUid: string
    }
  >({
    mutationFn: ({ projectId, workflowUid }) =>
      cancelProjectWorkflowRuns(projectId, workflowUid),
    onSuccess: async (_, { projectId }) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['projects', projectId, 'workflows'],
        }),
        queryClient.invalidateQueries({
          queryKey: ['projects', projectId, 'runs'],
        }),
        queryClient.invalidateQueries({ queryKey: ['runs'] }),
        queryClient.invalidateQueries({ queryKey: ['runCount'] }),
        queryClient.invalidateQueries({ queryKey: ['runStats'] }),
        queryClient.invalidateQueries({ queryKey: ['node-runs'] }),
        queryClient.invalidateQueries({ queryKey: ['foreach-items'] }),
      ])
    },
  })
}
