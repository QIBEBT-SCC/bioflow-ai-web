import type {
  RunFileNode,
  TableDataKind,
  TablePreviewColumn,
  TablePreviewFilter,
  TablePreviewMeta,
  TablePreviewPage,
  TablePreviewProfile,
  TablePreviewSort,
} from '@/types/run'

export type DownstreamNodeType =
  | 'ds_sample_collection'
  | 'ds_project_file'
  | 'ds_transform'
  | 'ds_plot'
  | 'ds_export'
  | 'ds_code'

export type DownstreamHandleKind = 'table' | 'path' | 'image'

export type DownstreamParamKind = 'bool' | 'int' | 'float' | 'str' | 'select'

export type DownstreamReturnKind = 'table' | 'image' | 'path' | 'none'

export type DownstreamFreshness = 'fresh' | 'stale' | 'missing' | 'failed'

export type DownstreamTriggerMode =
  | 'full'
  | 'single_node'
  | 'from_node'
  | 'agent_step'

export type DownstreamRunStatus =
  | 'pending'
  | 'running'
  | 'succeeded'
  | 'failed'
  | 'cancelled'

export type DownstreamNodeRunStatus =
  | 'pending'
  | 'running'
  | 'succeeded'
  | 'cached'
  | 'failed'
  | 'cancelled'

export interface DownstreamHandle {
  name: string
  kind: DownstreamHandleKind
  required: boolean
}

export interface DownstreamParamSpec {
  name: string
  kind: DownstreamParamKind
  required: boolean
  default: unknown
  options: unknown[]
}

export interface DownstreamDiagnostic {
  level: 'error' | 'warning'
  code: string
  message: string
  node_id: string | null
  line: number | null
  column: number | null
}

export interface DownstreamNodePosition {
  x: number
  y: number
}

export interface DownstreamNode {
  id: string
  type: DownstreamNodeType
  mark_name: string | null
  keyword: string | null
  output: string | null
  label: string | null
  params: Record<string, unknown>
  code: string | null
  input_handles: DownstreamHandle[]
  output_handles: DownstreamHandle[]
  params_spec: DownstreamParamSpec[]
  has_output_dir: boolean
  return_kind: DownstreamReturnKind
  freshness: DownstreamFreshness
  fingerprint: string | null
  artifact_summary: Record<string, unknown> | null
  diagnostics: DownstreamDiagnostic[]
}

export interface DownstreamEdge {
  source_node: string
  source_handle: string
  target_node: string
  target_handle: string
}

export interface DownstreamNodeRun {
  uid: string
  run_uid: string
  node_id: string
  node_type: string
  status: DownstreamNodeRunStatus
  fingerprint: string | null
  output_kind: DownstreamReturnKind
  output_path: string | null
  extra_outputs: Record<string, unknown>
  log_path: string | null
  error_message: string | null
  duration_ms: number
  update_time: string
}

export interface DownstreamRunPublic {
  uid: string
  workflow_uid: string
  project_id: number
  owner_id: number
  trigger_mode: DownstreamTriggerMode
  target_node_id: string | null
  status: DownstreamRunStatus
  celery_task_id: string | null
  env_hash: string | null
  error_message: string | null
  start_time: string | null
  end_time: string | null
  create_time: string
}

export interface DownstreamRunDetail extends DownstreamRunPublic {
  node_runs: DownstreamNodeRun[]
}

export interface DownstreamWorkflowSummary {
  uid: string
  project_id: number
  owner_id: number
  name: string
  description: string
  node_count: number
  latest_run: DownstreamRunPublic | null
  outputs_preview: string[]
  create_time: string
  update_time: string
}

export interface DownstreamWorkflowDetail {
  uid: string
  project_id: number
  owner_id: number
  name: string
  description: string
  ui_layout: Record<string, DownstreamNodePosition>
  nodes: DownstreamNode[]
  edges: DownstreamEdge[]
  dependencies: string[]
  dev_dependencies: string[]
  pyproject_toml: string
  env_hash: string
  revision: string
  diagnostics: DownstreamDiagnostic[]
  latest_run: DownstreamRunPublic | null
  is_locked: boolean
  create_time: string
  update_time: string
}

export interface DownstreamNodePayload {
  id: string
  type: DownstreamNodeType
  mark_name?: string | null
  keyword?: string | null
  output?: string | null
  label?: string | null
  params?: Record<string, unknown>
  code?: string | null
}

export interface DownstreamWorkflowCreate {
  name: string
  description?: string
  init_env?: boolean
}

export interface DownstreamWorkflowReplace {
  name?: string | null
  description?: string | null
  nodes: DownstreamNodePayload[]
  edges: DownstreamEdge[]
  ui_layout?: Record<string, DownstreamNodePosition> | null
  pyproject_toml?: string | null
}

export interface DownstreamNodePatch {
  code?: string | null
  params?: Record<string, unknown> | null
  output?: string | null
  label?: string | null
  mark_name?: string | null
  keyword?: string | null
}

export interface DownstreamNodePatchResponse {
  node: DownstreamNode
  revision: string
  freshness: DownstreamFreshness
  diagnostics: DownstreamDiagnostic[]
}

export interface DownstreamExecuteRequest {
  mode: 'full' | 'single_node' | 'from_node'
  target_node_id?: string | null
}

export interface DownstreamEnvSyncResponse {
  synced: boolean
  env_hash: string
  log: string
}

export interface DownstreamNodeLogResponse {
  run_uid: string
  node_id: string
  log_path: string
  content: string
  offset: number
  start_offset?: number
  total_bytes?: number
  truncated?: boolean
}

export interface AvailableSampleCollection {
  mark_name: string
  sample_count: number
  rel_path: string
}

export interface AvailableProjectFile {
  keyword: string
  description: string
  is_dynamic: boolean
  is_dir: boolean
  rel_path: string
  producer_workflow_uid: string | null
  producer_run_uid: string | null
}

export interface AvailableInputsResponse {
  sample_collections: AvailableSampleCollection[]
  project_marks: AvailableProjectFile[]
  project_files: AvailableProjectFile[]
}

export interface ParseSignatureResponse {
  input_handles: DownstreamHandle[]
  output_handles: DownstreamHandle[]
  params: DownstreamParamSpec[]
  has_output_dir: boolean
  return_kind: DownstreamReturnKind
  diagnostics: DownstreamDiagnostic[]
  is_valid: boolean
}

export interface DownstreamOutputsListResponse {
  items: RunFileNode[]
}

export type DownstreamTableMeta = {
  kind: 'csv' | 'tsv' | 'parquet'
  supported: true
  file_size: number
  row_count: number
  delimiter?: ',' | '\t' | null
  columns: TablePreviewColumn[]
  page: TablePreviewPage
  freshness: DownstreamFreshness
  is_stale: boolean
}

export type DownstreamTablePage = TablePreviewPage & {
  freshness: DownstreamFreshness
  is_stale: boolean
}

export type DownstreamTableProfile = TablePreviewProfile & {
  freshness: DownstreamFreshness
  is_stale: boolean
}

export type {
  RunFileNode,
  TableDataKind,
  TablePreviewColumn,
  TablePreviewFilter,
  TablePreviewMeta,
  TablePreviewPage,
  TablePreviewProfile,
  TablePreviewSort,
}

export const ACTIVE_DOWNSTREAM_RUN_STATUSES: DownstreamRunStatus[] = [
  'pending',
  'running',
]
