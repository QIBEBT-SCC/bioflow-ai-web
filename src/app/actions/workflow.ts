import { clientFetch } from '@/lib/api-client'
import type {
  ExecutionScope,
  PaginatedWorkflows,
  SimpleWorkflowInfo,
  Workflow,
  WorkflowDefinition,
  WorkflowSearchResult,
  WorkflowType,
} from '@/types/workflow'

/**
 * 获取workflow列表（分页）
 */
export async function getWorkflows(
  offset: number = 0,
  limit: number = 8,
  wfType?: WorkflowType,
  query: string = '',
): Promise<PaginatedWorkflows> {
  return await clientFetch<PaginatedWorkflows>('/workflows', {
    params: {
      offset: String(offset),
      limit: String(limit),
      ...(wfType !== undefined ? { wf_type: String(wfType) } : {}),
      ...(query ? { q: query } : {}),
    },
  })
}

export async function searchSubgraphs(
  query: string,
  limit: number = 20,
): Promise<SimpleWorkflowInfo[]> {
  return await clientFetch<SimpleWorkflowInfo[]>('/workflows/search', {
    params: { q: query, wf_type: '0', limit: String(limit) },
  })
}

export async function searchWorkflows(
  query: string,
  wfType: WorkflowType,
): Promise<WorkflowSearchResult[]> {
  return await clientFetch<WorkflowSearchResult[]>('/workflows/search', {
    params: { q: query, wf_type: String(wfType), limit: '20' },
  })
}

/**
 * 获取单个workflow详情
 */
export async function getWorkflow(
  uid: string,
  projectId?: string,
): Promise<Workflow> {
  return await clientFetch<Workflow>(
    projectId ? `/projects/${projectId}/workflows/${uid}` : `/workflows/${uid}`,
  )
}

/**
 * 保存新的workflow
 */
export async function saveWorkflow(
  workflow: Workflow,
  projectId?: string,
): Promise<string> {
  if (projectId) {
    const { name, description, execution_scope, workflow: graph } = workflow
    return clientFetch<string>(`/projects/${projectId}/workflows`, {
      method: 'POST',
      body: JSON.stringify({
        name,
        description,
        execution_scope,
        workflow: graph,
      }),
    })
  }
  return await clientFetch<string>('/workflows', {
    method: 'POST',
    body: JSON.stringify(workflow),
  })
}

/**
 * 更新已有workflow（名称和/或定义）
 */
export async function updateWorkflow(
  uid: string,
  data: {
    enabled?: boolean
    revision?: number
    name?: string
    description?: string
    public?: boolean
    workflow?: WorkflowDefinition
    execution_scope?: ExecutionScope
  },
  projectId?: string,
): Promise<number | string> {
  return clientFetch<number | string>(
    projectId ? `/projects/${projectId}/workflows/${uid}` : `/workflows/${uid}`,
    {
      method: 'PATCH',
      body: JSON.stringify(data),
    },
  )
}

/**
 * 删除workflow
 */
export async function deleteWorkflow(uid: string): Promise<void> {
  await clientFetch(`/workflows/${uid}`, {
    method: 'DELETE',
  })
}
