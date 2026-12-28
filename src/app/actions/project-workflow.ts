import { clientFetch, clientFetchV2 } from '@/lib/api-client'
import { triggerNativeDownload } from '@/lib/download'
import type {
  AddWorkflowRequest,
  ProjectWorkflow,
  WorkflowRunCancelResult,
  WorkflowRunResult,
} from '@/types/project-workflow'
import type {
  PaginatedWorkflowRunsV2,
  ProjectWorkflowRunRequestV2,
  WorkflowRunStatisticsV2,
} from '@/types/workflow-v2'

/**
 * 添加工作流到项目
 */
export async function addWorkflowToProject(
  projectId: string,
  data: AddWorkflowRequest,
): Promise<string> {
  return await clientFetch<string>(`/projects/${projectId}/workflows/import`, {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

/**
 * 获取项目的工作流列表
 */
export async function getProjectWorkflows(
  projectId: string,
  offset: number = 0,
  limit: number = 20,
): Promise<ProjectWorkflow[]> {
  return await clientFetch<ProjectWorkflow[]>(
    `/projects/${projectId}/workflows`,
    {
      params: {
        offset: String(offset),
        limit: String(limit),
      },
    },
  )
}

/**
 * 从项目移除工作流
 */
export async function removeWorkflowFromProject(
  projectId: string,
  workflowUid: string,
): Promise<{ message: string }> {
  return await clientFetch<{ message: string }>(
    `/projects/${projectId}/workflows/${workflowUid}`,
    {
      method: 'DELETE',
    },
  )
}

export async function resetProjectWorkflowRuns(
  projectId: string,
  workflowUid: string,
): Promise<void> {
  await clientFetchV2<void>(
    `/projects/${projectId}/workflows/${workflowUid}/runs`,
    {
      method: 'DELETE',
    },
  )
}

/**
 * 运行工作流
 */
export async function runWorkflow(
  projectId: string,
  workflowUid: string,
  data: ProjectWorkflowRunRequestV2,
): Promise<WorkflowRunResult> {
  return await clientFetchV2<WorkflowRunResult>(
    `/projects/${projectId}/workflows/${workflowUid}/run`,
    {
      method: 'POST',
      body: JSON.stringify(data),
    },
  )
}

/**
 * 批量取消项目工作流下所有未结束的运行实例
 */
export async function cancelProjectWorkflowRuns(
  projectId: string,
  workflowUid: string,
): Promise<WorkflowRunCancelResult> {
  return await clientFetchV2<WorkflowRunCancelResult>(
    `/projects/${projectId}/workflows/${workflowUid}/cancel`,
    {
      method: 'POST',
    },
  )
}

/**
 * 获取项目的运行历史
 */
export async function getProjectRuns(
  projectId: string,
  offset: number = 0,
  limit: number = 20,
  workflowUid?: string,
): Promise<PaginatedWorkflowRunsV2> {
  return await clientFetchV2<PaginatedWorkflowRunsV2>(
    `/projects/${projectId}/runs`,
    {
      params: {
        offset: String(offset),
        limit: String(limit),
        ...(workflowUid ? { workflow_uid: workflowUid } : {}),
      },
    },
  )
}

/**
 * 获取项目运行实例统计信息
 */
export async function getProjectRunStats(
  projectId: string,
): Promise<WorkflowRunStatisticsV2> {
  return await clientFetchV2<WorkflowRunStatisticsV2>(
    `/projects/${projectId}/runs/stats`,
  )
}

export function getWorkflowPackageDownloadUrl(
  projectId: string,
  workflowUid: string,
): string {
  return `/api/v2/projects/${projectId}/workflows/${workflowUid}/package`
}

/**
 * 下载工作流所有运行结果打包（zip）
 */
export async function downloadWorkflowPackage(
  projectId: string,
  workflowUid: string,
): Promise<void> {
  await clientFetchV2(
    `/projects/${projectId}/workflows/${workflowUid}/package`,
    {
      method: 'HEAD',
      raw: true,
    },
  )
  triggerNativeDownload(getWorkflowPackageDownloadUrl(projectId, workflowUid))
}

export function shareWorkflow(
  projectId: string,
  uid: string,
  revision: number,
) {
  return clientFetch<string>(`/projects/${projectId}/workflows/${uid}/share`, {
    method: 'POST',
    body: JSON.stringify({ revision }),
  })
}

export function setProjectWorkflowEnabled(
  projectId: string,
  workflowUid: string,
  revision: number,
  enabled: boolean,
) {
  return clientFetch<number>(
    `/projects/${projectId}/workflows/${workflowUid}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ revision, enabled }),
    },
  )
}
