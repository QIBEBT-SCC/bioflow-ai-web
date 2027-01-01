export type SelectableAgentName =
  | 'workflow-editor'
  | 'workflow-assistant'
  | 'downstream-builder'
  | 'project-planner'
  | 'tool-generator'

export type ExecutionMode = 'auto' | 'auto-executor'
export type AgentName = SelectableAgentName | ExecutionMode

export type AgentStatus =
  | 'queued'
  | 'running'
  | 'waiting_input'
  | 'cancel_requested'
  | 'cancelled'
  | 'completed'
  | 'failed'

export type AgentEventType =
  | 'run.queued'
  | 'run.started'
  | 'run.progress'
  | 'run.usage'
  | 'run.interrupted'
  | 'resource.changed'
  | 'run.cancel_requested'
  | 'run.cancelled'
  | 'run.completed'
  | 'run.failed'
  | 'run.input_queued'
  | 'run.input_applied'
  | 'run.input_closed'

export interface AgentTextPart {
  type: 'text'
  text: string
}

export interface AgentImagePart {
  type: 'image'
  id: string
  url: string
  media_type: 'image/png' | 'image/jpeg' | 'image/webp'
  filename: string
  width: number
  height: number
  source_format: 'PNG' | 'JPEG' | 'WEBP' | 'TIFF' | 'SVG'
  page: number
  page_count: number
  conversion_note: string | null
}

export interface AgentPDFPart {
  type: 'pdf'
  id: number
  file_id: string
  filename: string
}

export interface AgentWorkflowNodeReference {
  run_uid: string
  generation: number
  subgraph_path: string[]
  node_id: string
}

export interface AgentWorkflowNodePart extends AgentWorkflowNodeReference {
  type: 'workflow_node'
  name: string
  node_type: string
  subgraph_labels: string[]
}

export interface AgentFileReferencePart {
  type: 'file_ref'
  id: string
  href: string
  filename: string
  label: string
  kind: 'image' | 'markdown' | 'table' | 'pdf' | 'json' | 'text' | 'file'
  size: number
}

export type AgentMessagePart =
  | AgentFileReferencePart
  | AgentTextPart
  | AgentImagePart
  | AgentPDFPart
  | AgentWorkflowNodePart

export interface AgentMessage {
  uid: string
  session_uid: string
  run_uid: string
  role: 'user' | 'assistant'
  parts: AgentMessagePart[]
  create_time: string
}

export interface AgentInterrupt {
  kind?: string
  question?: string
  questions?: AgentQuestion[]
  message?: string
  plan?: string
  [key: string]: unknown
}

export interface AgentQuestion {
  question: string
  choices: string[]
}

export interface AgentQuestionAnswer {
  question: string
  answer: string
}

export interface AgentToolArtifact {
  type: 'tool'
  uid: string
  name?: string | null
  description?: string | null
}

export interface AgentResult {
  execution_uid?: string
  execution_status?: string
  batch_uid?: string
  artifacts?: AgentToolArtifact[]
  tool_uid?: string
  name?: string | null
  diagnosis_path?: string | null
  source_run_uid?: string | null
  workflow_uid?: string | null
  workflow_uids?: string[]
  changed_workflow_uids?: string[]
  workflow_changed?: boolean
  diagnosis_run_uid?: string | null
  update_path?: string | null
  downstream_workflow_uid?: string | null
  downstream_run_uid?: string | null
  [key: string]: unknown
}

export interface AgentRun {
  uid: string
  session_uid: string
  project_id: number | null
  agent_name: AgentName
  status: AgentStatus
  interrupt_payload: AgentInterrupt | null
  result_payload: AgentResult | null
  error_code: string | null
  error_message: string | null
  cancel_requested: boolean
  heartbeat_at: string | null
  retry_of_uid: string | null
  create_time: string
  start_time: string | null
  end_time: string | null
  update_time: string
}

export interface AgentSession {
  uid: string
  owner_id: number
  project_id: number | null
  title: string
  create_time: string
  update_time: string
  latest_run: AgentRun | null
  has_waiting_execution?: boolean
}

export interface AgentSessionPage {
  limit: number
  has_more: boolean
  next_cursor: string | null
  data: AgentSession[]
}

export interface AgentEvent {
  id: number
  run_uid: string
  event_type: AgentEventType
  payload: Record<string, unknown>
  create_time: string
}

export const ACTIVE_AGENT_STATUSES: AgentStatus[] = [
  'queued',
  'running',
  'waiting_input',
  'cancel_requested',
]

export const STREAMING_AGENT_STATUSES: AgentStatus[] = [
  'queued',
  'running',
  'cancel_requested',
]
