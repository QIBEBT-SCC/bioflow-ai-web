import type { ExecutionScope } from '@/types/workflow'

/**
 * 项目工作流信息
 */
export interface ProjectWorkflow {
  workflow_uid: string
  workflow_name: string
  create_time: string
  update_time: string
  revision: number
  enabled: boolean
  execution_scope?: ExecutionScope
  active_run_count?: number
  cancelling_run_count?: number
}

/**
 * 添加工作流到项目请求
 */
export interface AddWorkflowRequest {
  template_uid: string
}

/**
 * 工作流运行结果
 */
export interface WorkflowRunResult {
  run_uids: string[]
  count: number
}

/**
 * 批量取消工作流运行结果
 */
export interface WorkflowRunCancelResult {
  run_uids: string[]
  count: number
}
