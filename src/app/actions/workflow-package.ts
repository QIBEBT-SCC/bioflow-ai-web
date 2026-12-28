import { getProjectWorkflows } from '@/app/actions/project-workflow'
import { clientFetch } from '@/lib/api-client'
import type { ProjectWorkflow } from '@/types/project-workflow'
import type {
  ExportMode,
  ExportReview,
  ExportSelection,
  ImportOptions,
  ImportResult,
  ImportReview,
  StaticToolsImportResult,
} from '@/types/workflow-package'

export async function listExportWorkflows(projectId: string) {
  const workflows: ProjectWorkflow[] = []
  const limit = 100
  while (true) {
    const page = await getProjectWorkflows(projectId, workflows.length, limit)
    workflows.push(...page)
    if (page.length < limit) return workflows
  }
}

export function inspectWorkflowExport(
  projectId: string,
  selection: ExportSelection,
  signal: AbortSignal,
) {
  return clientFetch<ExportReview>(
    `/projects/${projectId}/workflows/export/inspect`,
    {
      method: 'POST',
      body: JSON.stringify(selection),
      signal,
    },
  )
}

export function exportWorkflowPackage(
  projectId: string,
  selection: ExportSelection,
  reviewHash: string,
  mode: ExportMode,
) {
  return clientFetch(`/projects/${projectId}/workflows/export`, {
    method: 'POST',
    raw: true,
    body: JSON.stringify({ ...selection, mode, review_hash: reviewHash }),
  })
}

function packageForm(file: File, options?: ImportOptions) {
  const body = new FormData()
  body.append('file', file)
  if (options) body.append('options', JSON.stringify(options))
  return body
}

export function inspectWorkflowImport(file: File, projectId?: string) {
  const path = projectId
    ? `/projects/${projectId}/workflows/import`
    : '/projects/from-package'
  return clientFetch<ImportReview>(`${path}/inspect`, {
    method: 'POST',
    body: packageForm(file),
  })
}

export function importWorkflowPackage(
  file: File,
  options: ImportOptions,
  projectId?: string,
) {
  const path = projectId
    ? `/projects/${projectId}/workflows/import/commit`
    : '/projects/from-package'
  return clientFetch<ImportResult>(path, {
    method: 'POST',
    body: packageForm(file, options),
  })
}

export function importStaticTools(file: File) {
  return clientFetch<StaticToolsImportResult>('/tools/import-static', {
    method: 'POST',
    body: packageForm(file),
  })
}
