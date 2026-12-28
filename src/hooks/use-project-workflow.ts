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
  getProjectRunStats,
  getProjectRuns,
  getProjectWorkflows,
  removeWorkflowFromProject,
  resetProjectWorkflowRuns,
  runWorkflow,
  setProjectWorkflowEnabled,
} from '@/app/actions/project-workflow'
import { invalidateAndBroadcast } from '@/lib/cache-sync'
import {
  downstreamQueryKeys,
  monitorQueryKeys,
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
    refetchInterval,
  })
}

export function useProjectRuns(
  projectId: string,
  offset: number = 0,
  limit: number = 100,
  refetchInterval?:
    | number
    | false
    | ((query: Query<WorkflowRunSummaryV2[]>) => number | false | undefined),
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
    refetchOnWindowFocus: true,
    refetchInterval,
  })
}

export function useProjectRunStats(projectId: string) {
  return useQuery<WorkflowRunStatisticsV2>({
    queryKey: projectQueryKeys.runStats(projectId),
    queryFn: () => getProjectRunStats(projectId),
    enabled: !!projectId,
    refetchOnWindowFocus: true,
  })
}

// ============================================
// Mutation Hooks (数据变更)
// ============================================

export function useAddWorkflowToProject(targetId?: string) {
  const queryClient = useQueryClient()
  return useMutation({
    scope: targetId ? { id: `import-templates-${targetId}` } : undefined,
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
    onSuccess: (_, { projectId, workflowUid }) => {
      queryClient.removeQueries({
        queryKey: projectQueryKeys.workflow(projectId, workflowUid),
      })
      void invalidateAndBroadcast(queryClient, [
        projectQueryKeys.runsAll(projectId),
        monitorQueryKeys.all,
        nodeRunQueryKeys.all,
        sampleQueryKeys.project(projectId),
        sampleQueryKeys.fileMappingsAll(projectId),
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
        monitorQueryKeys.all,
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
    onSuccess: () => {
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
        projectQueryKeys.workflowsAll(projectId),
      ])
    },
  })
}

export function useToggleProjectWorkflowEnabled() {
  const queryClient = useQueryClient()
  const t = useTranslations('Project.workflow')
  return useMutation({
    mutationFn: ({
      projectId,
      workflowUid,
      revision,
      enabled,
    }: {
      projectId: string
      workflowUid: string
      revision: number
      enabled: boolean
    }) => setProjectWorkflowEnabled(projectId, workflowUid, revision, enabled),
    onSuccess: (_, { projectId, workflowUid, enabled }) => {
      void invalidateAndBroadcast(queryClient, [
        projectQueryKeys.workflowsAll(projectId),
        projectQueryKeys.workflow(projectId, workflowUid),
      ])
      toast.success(enabled ? t('enableSuccess') : t('disableSuccess'))
    },
    onError: (error, { enabled }) => {
      toast.error(
        error instanceof Error
          ? error.message
          : enabled
            ? t('enableFailed')
            : t('disableFailed'),
      )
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
        monitorQueryKeys.all,
        nodeRunQueryKeys.all,
        runQueryKeys.foreachItemsAll,
      ])
    },
  })
}
