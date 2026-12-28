import type { WorkflowRunStatusV2 } from '@/types/workflow-v2'

export enum ToolType {
  DOCKER = 0,
  DOCKER_PASSTHROUGH = 1,
}

export interface ToolTag {
  id: number
  name: string
}

export const isAssignableTag = (tag: ToolTag) => tag.name !== 'Prebuilt'

export interface ToolGroup {
  id: number
  name: string
  parent_id?: number | null
  tool_count: number
}

export interface ImageConfig {
  registry: string
  namespace: string
  repository: string
  tag: string
}

export interface ToolImage {
  uid?: string
  readonly ref?: string
  name: string
  aliases: string[]
  version: string
  description: string
  homepage: string
  paper_link: string
  image: ImageConfig
}

export interface ToolImagePublic {
  uid: string
  readonly ref: string
  name: string
  aliases: string[]
  version: string
  description: string
  homepage: string
  paper_link: string
  image: ImageConfig

  tools: SimpleToolInfo[]
}

export interface PaginatedToolImages {
  total: number
  offset: number
  limit: number
  has_more: boolean
  data: ToolImage[]
}

export interface PaginatedTools {
  total: number
  offset: number
  limit: number
  has_more: boolean
  data: SimpleToolInfo[]
}

export type ToolWorkflowUsageSource = 'project' | 'template' | 'subgraph'

export interface ToolWorkflowUsage {
  source_type: ToolWorkflowUsageSource
  project_id: number | null
  project_name: string | null
  uid: string
  name: string
  description: string
  node_count: number
}

export interface ToolRunUsage {
  uid: string
  name: string
  project_id: number | null
  project_name: string | null
  workflow_uid: string | null
  workflow_name: string | null
  status: WorkflowRunStatusV2
  create_time: string | null
  task_count: number
}

export interface ToolUsage {
  workflow_total: number
  run_total: number
  workflow_offset: number
  run_offset: number
  limit: number
  workflows: ToolWorkflowUsage[]
  runs: ToolRunUsage[]
}

// 参数定义接口
export interface ParamDefine {
  description?: string
  command: string
  is_position: boolean
  index?: number
}

// 输出文件接口
export interface FileMount {
  name: string
  description?: string
  file_path: string
  file_type: 'INPUT' | 'OUTPUT'
  is_report: boolean
  is_log: boolean
  is_required?: boolean
  mount_path: string
}

export interface ToolHelpDoc {
  uid?: string
  help_command: string
  description?: string
  content: string
}

export interface SimpleToolDoc {
  uid: string
  help_command: string
}

// 工具创建接口 - 与后端 Pydantic 模型匹配
export interface DockerToolCreate {
  tool_type: ToolType
  name: string
  image_uid: string
  description: string
  help_command: string

  group_id: number
  tag_ids: number[] // 后端期望 ID 数组

  command_template: string
  dynamic_params: ParamDefine[]
  immutable_static_params: string // 后端期望 str,不是 null
  modifiable_static_params: string // 后端期望 str,不是 null
  file_mounts: FileMount[]
}

export interface DockerToolUpdate {
  tool_type: ToolType
  name: string
  image_uid: string
  description: string
  help_doc_uid: string

  group_id: number
  tags: ToolTag[]

  command_template: string
  dynamic_params: ParamDefine[]
  immutable_static_params?: string | null
  modifiable_static_params?: string | null
  file_mounts: FileMount[]
}

export interface SimpleToolInfo {
  uid: string
  name: string
  description: string
  tool_type: ToolType
  group_id?: number
  image: ToolImage
  tags: ToolTag[]
}

export interface ToolInfo {
  id: number
  uid: string
  name: string
  description: string
  tool_type: ToolType
  group_id?: number
  command_template: string
  dynamic_params: ParamDefine[]
  immutable_static_params?: string | null
  modifiable_static_params?: string | null
  file_mounts: FileMount[]
  complete_command: string
  tags: ToolTag[]
  help_doc: ToolHelpDoc | null
  image: ToolImage
}

export interface ToolInfo4Task {
  id: number
  name: string
  description: string
  file_mounts: FileMount[]
}

export interface AIGenProp {
  name: string
  description: string
  help_command: string
  repository: string
  tag?: string
}

export enum EventType {
  LOADING = 'loading',
  ERROR = 'error',
  GENERATING = 'generating',
  SUCCESS = 'success',
}

export interface ToolSSEEventData {
  event: EventType
  data: string | AIGenTool
}

// AI生成的工具配置结果类型
export interface AIGenTool {
  name: string
  description: string
  command_template: string
  dynamic_params: ParamDefine[]
  immutable_static_params?: string | null
  modifiable_static_params?: string | null
  file_mounts: FileMount[]
}
