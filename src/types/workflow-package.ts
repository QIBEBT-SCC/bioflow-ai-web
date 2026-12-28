import type { HandleDefine } from '@/types/node'
import type {
  FileMount,
  ImageConfig,
  ParamDefine,
  ToolType,
} from '@/types/tool'
import type { ExecutionScope, WorkflowDefinition } from '@/types/workflow'

interface WorkflowRevision {
  uid: string
  revision: number
}

export interface ExportSelection {
  selection: 'enabled' | 'selected'
  workflows: WorkflowRevision[]
  include_upstream: boolean
}

export type ExportMode = 'portable' | 'standalone'

interface PackageWorkflow extends WorkflowRevision {
  name: string
  description: string
  execution_scope: ExecutionScope
  workflow: WorkflowDefinition
}

interface ToolReference {
  uid: string
  name: string
}

interface StaticTool extends ToolReference {
  image_uid: string
  description: string
  tool_type: ToolType
  command_template: string
  dynamic_params: (Omit<ParamDefine, 'index'> & { index: number | null })[]
  immutable_static_params: string | null
  modifiable_static_params: string | null
  file_mounts: FileMount[]
}

interface StaticImage {
  uid: string
  name: string
  image: ImageConfig
}

interface DatabaseRequirement {
  resource_ref: string
  name: string
  description: string | null
}

interface InputRequirement {
  kind:
    | 'sample_file'
    | 'project_file'
    | 'sample_metadata'
    | 'sample_mark_collection'
    | 'genome'
  ref: string
  required_index: string[]
}

interface PackageReview {
  project: { name: string; description: string }
  workflows: PackageWorkflow[]
  mark_dependencies: Record<string, Record<string, string>>
  warnings: string[]
}

export interface ExportReview extends PackageReview {
  review_hash: string
  execution_order: string[]
  prebuilt_tools: ToolReference[]
  custom_tools: StaticTool[]
  resources: {
    databases: DatabaseRequirement[]
    input_requirements: InputRequirement[]
  }
}

export interface ImportReview extends PackageReview {
  package_hash: string
  tool_ports: Record<
    string,
    { input_handles: HandleDefine[]; output_handles: HandleDefine[] }
  >
  reused_tools: string[]
  missing_prebuilt_tools: ToolReference[]
  third_party_tools: {
    tool: StaticTool
    image: StaticImage
    image_exists: boolean
  }[]
  missing_tools_payload: {
    filename: 'missing-tools.bflow.zip'
    zip_base64: string
    custom_tools: StaticTool[]
    images: StaticImage[]
  } | null
  database_bindings: (DatabaseRequirement & {
    candidates: { id: number; name: string }[]
  })[]
  input_requirements: InputRequirement[]
  mark_conflicts: Record<
    string,
    ('duplicate_producer' | 'saved_workflow' | 'dynamic' | 'static')[]
  >
  blockers: string[]
}

export interface ImportOptions {
  package_hash: string
  database_bindings: Record<string, number>
  input_bindings: Record<string, string>
  mark_renames: Record<string, string>
  name?: string
  description?: string
}

export interface ImportResult {
  project_id: number
  workflow_uids: string[]
}

export interface StaticToolsImportResult {
  created_tools: string[]
  reused_tools: string[]
  created_images: string[]
}
