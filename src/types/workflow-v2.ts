import type { Edge } from '@xyflow/react'
import type { WorkflowInterface, WorkflowNode } from '@/types/workflow'

export enum WorkflowRunStatusV2 {
  PENDING = 'pending',
  RUNNING = 'running',
  SUCCEEDED = 'succeeded',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
}

export enum NodeRunStatusV2 {
  PENDING = 'pending',
  READY = 'ready',
  QUEUED = 'queued',
  RUNNING = 'running',
  SUCCEEDED = 'succeeded',
  FAILED = 'failed',
  BLOCKED = 'blocked',
  SKIPPED = 'skipped',
  CANCELLED = 'cancelled',
}

export interface NodeRunStatisticsV2 {
  total: number
  pending: number
  ready: number
  queued: number
  running: number
  succeeded: number
  failed: number
  blocked: number
  skipped?: number
  cancelled?: number
  reused?: number
}

export interface WorkflowRunStatisticsV2 {
  total: number
  pending: number
  running: number
  succeeded: number
  failed: number
  cancelled?: number
}

export interface SubgraphRunStateV2 {
  status: NodeRunStatusV2
  output_states?: Record<string, NodeRunStatusV2> | null
}

export interface NodeRunDataV2 extends SubgraphRunStateV2 {
  control?: {
    mode?: 'rule' | 'llm'
    selected_case?: string
    observed_value?: string | number | null
    observation_signature?: string | null
    reason?: string | null
    model_id?: number | null
    model_name?: string | null
    decision_version?: number
    selected_source_uid?: string
    selected_handle?: string
  } | null
  uid?: string
  run_uid?: string | null
  reused?: boolean
  item_statistics?: Record<string, number> | null
  create_time?: string | null
  start_time?: string | null
  end_time?: string | null
}

export interface WorkflowRunSummaryV2 {
  uid: string
  generation: number
  name: string
  owner_id: number
  project_id: number | null
  workflow_uid: string | null
  sample_uid: string | null
  parent_node_uid?: string | null
  parent_run_uid?: string | null
  parent_run_name?: string | null
  parent_node_name?: string | null
  item_key?: string | null
  item_name?: string | null
  base_dir: string
  status: WorkflowRunStatusV2
  settled: boolean
  cancel_requested?: boolean
  create_time: string | null
  start_time: string | null
  end_time: string | null
  node_statistics: NodeRunStatisticsV2
  reused_duration_seconds?: number
}

export interface WorkflowRunV2 extends WorkflowRunSummaryV2 {
  subgraph_states?: Record<string, SubgraphRunStateV2>
  nodes: WorkflowNode[]
  edges: Edge[]
  interface?: WorkflowInterface | null
}

export interface WorkflowRunPatchV2 {
  uid: string
  generation: number
  status: WorkflowRunStatusV2
  settled: boolean
  cancel_requested?: boolean
  start_time: string | null
  end_time: string | null
  node_statistics: NodeRunStatisticsV2
  reused_duration_seconds?: number
  subgraph_states?: Record<string, SubgraphRunStateV2>
  node_runs: Record<string, NodeRunDataV2>
  preview_data: Record<string, Record<string, string | number>>
}

export interface PaginatedWorkflowRunsV2 {
  total: number
  offset: number
  limit: number
  has_more: boolean
  data: WorkflowRunSummaryV2[]
}

export interface ProjectWorkflowRunRequestV2 {
  sample_uids?: string[]
  run_name_prefix?: string
}

export interface NodeRunRecordV2 {
  uid: string
  run_uid: string
  run_name: string
  generation: number
  definition_node_id: string
  node_type: string
  name: string
  track_progress?: boolean
  status: NodeRunStatusV2
  reused?: boolean
  owner_id: number
  owner_username: string
  project_id: number | null
  workflow_uid: string | null
  sample_uid: string | null
  parent_node_uid?: string | null
  item_name?: string | null
  create_time: string | null
  start_time: string | null
  end_time: string | null
}

export interface NodeRunV2 extends NodeRunRecordV2 {
  track_progress: boolean
  tool_uid: string | null
  tool_name: string | null
  tool_description: string | null
  base_dir: string | null
  commands: string | null
  error_message: string | null
  tool_output?: {
    result?: Record<string, unknown>
    log?: string | null
    reports?: Record<string, unknown>
  } | null
  system: string | null
  hostname: string | null
  worker_id: string | null
  queued_at: string | null
  heartbeat_at: string | null
}
