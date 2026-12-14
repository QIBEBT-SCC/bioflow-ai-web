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
import { invalidateAndBroadcast } from '@/lib/cache-sync'
import {
  downstreamQueryKeys,
  nodeRunQueryKeys,
  projectQueryKeys,
  runQueryKeys,
  sampleQueryKeys,
} from '@/lib/query-keys'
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
    queryKey: projectQueryKeys.workflows(projectId, offset, limit),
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
    queryKey: projectQueryKeys.runs(
      projectId,
      workflowUid ?? null,
      offset,
      limit,
    ),
    queryFn: async () => {
      const page = await getProjectRuns(projectId, offset, limit, workflowUid)
      return page.data
    },
    enabled: !!projectId,
    staleTime: 30 * 1000,
    refetchOnWindowFocus: true,
    refetchInterval,
  })
}

export function useProjectRunCount(projectId: string) {
  return useQuery<number>({
    queryKey: projectQueryKeys.runCount(projectId),
    queryFn: () => getProjectRunCount(projectId),
    enabled: !!projectId,
    staleTime: 30 * 1000,
    refetchOnWindowFocus: true,
  })
}

export function useProjectRunStats(projectId: string) {
  return useQuery<WorkflowRunStatisticsV2>({
    queryKey: projectQueryKeys.runStats(projectId),
    queryFn: () => getProjectRunStats(projectId),
    enabled: !!projectId,
    staleTime: 30 * 1000,
    refetchOnWindowFocus: true,
  })
}

export function useProjectRun(projectId: string, runUid: string) {
  return useQuery<WorkflowRunV2>({
    queryKey: projectQueryKeys.runDetail(projectId, runUid),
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
      void invalidateAndBroadcast(queryClient, [
        projectQueryKeys.workflowsAll(projectId),
      ])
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
      void invalidateAndBroadcast(queryClient, [
        projectQueryKeys.workflowsAll(projectId),
      ])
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
      await invalidateAndBroadcast(queryClient, [
        projectQueryKeys.runsAll(projectId),
        runQueryKeys.all,
        runQueryKeys.count(),
        runQueryKeys.stats(),
        nodeRunQueryKeys.all,
        sampleQueryKeys.project(projectId),
        sampleQueryKeys.fileMappingsAll(projectId),
        downstreamQueryKeys.availableInputs(projectId),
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
      void invalidateAndBroadcast(queryClient, [
        projectQueryKeys.runsAll(projectId),
        projectQueryKeys.runStats(projectId),
        projectQueryKeys.workflowsAll(projectId),
      ])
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
      await invalidateAndBroadcast(queryClient, [
        projectQueryKeys.workflowsAll(projectId),
        projectQueryKeys.runsAll(projectId),
        runQueryKeys.all,
        runQueryKeys.count(),
        runQueryKeys.stats(),
        nodeRunQueryKeys.all,
        runQueryKeys.foreachItemsAll,
      ])
    },
  })
}
