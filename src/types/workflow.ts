import type { Edge, Node, XYPosition } from '@xyflow/react'

export enum WorkflowType {
  SUBMODULE = 0,
  TEMPLATE = 1,
}

export enum ExecutionScope {
  SAMPLE_LEVEL = 0,
  PROJECT_LEVEL = 1,
}

export type WorkflowNode = Omit<Node, 'position'> & {
  position?: XYPosition | null
}

export interface PortTarget {
  node_id: string
  handle: string
}
export interface InterfaceInput {
  id: string
  name: string
  description: string
  targets: PortTarget[]
}
export interface InterfaceOutput {
  id: string
  name: string
  description: string
  source: PortTarget
}
export interface WorkflowInterface {
  positions?: { inputs: XYPosition; outputs: XYPosition }
  inputs: InterfaceInput[]
  outputs: InterfaceOutput[]
}

export type SwitchOperator = 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte'

export interface SwitchCase {
  id: string
  label?: string
  description?: string
  when?: { op: SwitchOperator; value: string | number } | null
  default?: boolean
}

export type SwitchConfig = { cases: SwitchCase[] } & (
  | {
      mode: 'rule'
      rule:
        | { kind: 'file_count'; patterns: string[] }
        | { kind: 'value'; value_type: 'number' | 'string' }
    }
  | { mode: 'llm'; prompt: string; model_role: 'agent' | 'simple' }
)

export interface SubgraphForeachConfig {
  input_port_id: string
  pattern: string
}

export interface WorkflowDefinition {
  interface?: WorkflowInterface | null
  nodes: WorkflowNode[]
  edges: Edge[]
}

export interface Workflow {
  enabled?: boolean
  revision?: number
  project_id?: number
  name: string
  description: string
  workflow: WorkflowDefinition
  public?: boolean
  wf_type?: WorkflowType
  execution_scope?: ExecutionScope
}

export interface SimpleWorkflowInfo {
  owner_id: number
  wf_type: WorkflowType
  uid: string
  name: string
  description: string
  execution_scope: ExecutionScope
  inputs: WorkflowPortSummary[]
  outputs: WorkflowPortSummary[]
}

export interface WorkflowSearchResult extends SimpleWorkflowInfo {
  relevance_score: number
}

export interface WorkflowPortSummary {
  id: string
  name: string
  description: string
}

export interface PaginatedWorkflows {
  total: number
  offset: number
  limit: number
  has_more: boolean
  data: SimpleWorkflowInfo[]
}
