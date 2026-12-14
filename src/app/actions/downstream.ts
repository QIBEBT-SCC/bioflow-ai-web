import { clientFetch } from '@/lib/api-client'
import type {
  AvailableInputsResponse,
  DownstreamEnvSyncResponse,
  DownstreamExecuteRequest,
  DownstreamNodeLogResponse,
  DownstreamNodePatch,
  DownstreamNodePatchResponse,
  DownstreamNodePosition,
  DownstreamNodeType,
  DownstreamOutputsListResponse,
  DownstreamRunPublic,
  DownstreamTableMeta,
  DownstreamTablePage,
  DownstreamTableProfile,
  DownstreamWorkflowCreate,
  DownstreamWorkflowDetail,
  DownstreamWorkflowReplace,
  DownstreamWorkflowSummary,
  ParseSignatureResponse,
  TablePreviewFilter,
  TablePreviewSort,
} from '@/types/downstream'

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? '/api/v1'

function basePath(projectId: string | number) {
  return `/projects/${projectId}/downstream`
}

export async function listDownstreamWorkflows(projectId: string | number) {
  return clientFetch<DownstreamWorkflowSummary[]>(basePath(projectId))
}

export async function createDownstreamWorkflow(
  projectId: string | number,
  data: DownstreamWorkflowCreate,
) {
  return clientFetch<DownstreamWorkflowDetail>(basePath(projectId), {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export async function getDownstreamWorkflow(
  projectId: string | number,
  wfUid: string,
) {
  return clientFetch<DownstreamWorkflowDetail>(
    `${basePath(projectId)}/${wfUid}`,
  )
}

export async function replaceDownstreamWorkflow(
  projectId: string | number,
  wfUid: string,
  data: DownstreamWorkflowReplace,
  ifMatch: string,
) {
  return clientFetch<DownstreamWorkflowDetail>(
    `${basePath(projectId)}/${wfUid}`,
    {
      method: 'PUT',
      headers: { 'If-Match': ifMatch },
      body: JSON.stringify(data),
    },
  )
}

export async function deleteDownstreamWorkflow(
  projectId: string | number,
  wfUid: string,
) {
  await clientFetch(`${basePath(projectId)}/${wfUid}`, { method: 'DELETE' })
}

export async function patchDownstreamNode(
  projectId: string | number,
  wfUid: string,
  nodeId: string,
  patch: DownstreamNodePatch,
  ifMatch: string,
) {
  return clientFetch<DownstreamNodePatchResponse>(
    `${basePath(projectId)}/${wfUid}/nodes/${encodeURIComponent(nodeId)}`,
    {
      method: 'PATCH',
      headers: { 'If-Match': ifMatch },
      body: JSON.stringify(patch),
    },
  )
}

export async function patchDownstreamLayout(
  projectId: string | number,
  wfUid: string,
  uiLayout: Record<string, DownstreamNodePosition>,
) {
  return clientFetch<Record<string, DownstreamNodePosition>>(
    `${basePath(projectId)}/${wfUid}/layout`,
    {
      method: 'PATCH',
      body: JSON.stringify({ ui_layout: uiLayout }),
    },
  )
}

export async function parseDownstreamSignature(
  projectId: string | number,
  nodeType: DownstreamNodeType,
  code: string,
  signal?: AbortSignal,
) {
  return clientFetch<ParseSignatureResponse>(
    `${basePath(projectId)}/parse-signature`,
    {
      method: 'POST',
      body: JSON.stringify({ node_type: nodeType, code }),
      signal,
    },
  )
}

export async function getDownstreamAvailableInputs(projectId: string | number) {
  return clientFetch<AvailableInputsResponse>(
    `${basePath(projectId)}/available-inputs`,
  )
}

export async function syncDownstreamEnv(
  projectId: string | number,
  wfUid: string,
  force: boolean = true,
) {
  return clientFetch<DownstreamEnvSyncResponse>(
    `${basePath(projectId)}/${wfUid}/env/sync`,
    {
      method: 'POST',
      params: { force: String(force) },
    },
  )
}

export async function executeDownstreamWorkflow(
  projectId: string | number,
  wfUid: string,
  request: DownstreamExecuteRequest,
) {
  return clientFetch<DownstreamRunPublic>(
    `${basePath(projectId)}/${wfUid}/execute`,
    {
      method: 'POST',
      body: JSON.stringify(request),
    },
  )
}

export async function streamDownstreamEvents(
  projectId: string | number,
  wfUid: string,
  lastId: string = '$',
  signal?: AbortSignal,
) {
  return clientFetch(`${basePath(projectId)}/${wfUid}/events`, {
    params: { last_id: lastId },
    headers: { Accept: 'text/event-stream' },
    signal,
    raw: true,
  })
}

export async function listDownstreamRuns(
  projectId: string | number,
  wfUid: string,
  offset: number = 0,
  limit: number = 20,
) {
  return clientFetch<DownstreamRunPublic[]>(
    `${basePath(projectId)}/${wfUid}/runs`,
    {
      params: { offset: String(offset), limit: String(limit) },
    },
  )
}

export async function getDownstreamNodeLog(
  projectId: string | number,
  wfUid: string,
  runUid: string,
  nodeId: string,
  options?: {
    offset?: number
    tailBytes?: number
    signal?: AbortSignal
  },
) {
  const params: Record<string, string> = {}
  if (options?.offset !== undefined) params.offset = String(options.offset)
  if (options?.tailBytes !== undefined)
    params.tail_bytes = String(options.tailBytes)

  return clientFetch<DownstreamNodeLogResponse>(
    `${basePath(projectId)}/${wfUid}/runs/${runUid}/nodes/${encodeURIComponent(nodeId)}/log`,
    {
      ...(Object.keys(params).length > 0 ? { params } : {}),
      signal: options?.signal,
    },
  )
}

export function getDownstreamNodeLogDownloadUrl(
  projectId: string | number,
  wfUid: string,
  runUid: string,
  nodeId: string,
): string {
  return `${API_BASE}${basePath(projectId)}/${wfUid}/runs/${runUid}/nodes/${encodeURIComponent(nodeId)}/log?download=true`
}

export async function getDownstreamNodeTable(
  projectId: string | number,
  wfUid: string,
  nodeId: string,
  offset: number = 0,
  limit: number = 50,
  signal?: AbortSignal,
) {
  return clientFetch<DownstreamTableMeta>(
    `${basePath(projectId)}/${wfUid}/nodes/${encodeURIComponent(nodeId)}/table`,
    {
      params: { offset: String(offset), limit: String(limit) },
      signal,
    },
  )
}

export async function queryDownstreamNodeTable(
  projectId: string | number,
  wfUid: string,
  nodeId: string,
  query: {
    offset: number
    limit: number
    columns: string[]
    sort: TablePreviewSort | null
    filters: TablePreviewFilter[]
  },
  signal?: AbortSignal,
) {
  return clientFetch<DownstreamTablePage>(
    `${basePath(projectId)}/${wfUid}/nodes/${encodeURIComponent(nodeId)}/table/query`,
    {
      method: 'POST',
      body: JSON.stringify(query),
      signal,
    },
  )
}

export async function profileDownstreamNodeTable(
  projectId: string | number,
  wfUid: string,
  nodeId: string,
  column: string,
  filters: TablePreviewFilter[],
  signal?: AbortSignal,
) {
  return clientFetch<DownstreamTableProfile>(
    `${basePath(projectId)}/${wfUid}/nodes/${encodeURIComponent(nodeId)}/table/profile`,
    {
      method: 'POST',
      body: JSON.stringify({ column, filters }),
      signal,
    },
  )
}

export async function listDownstreamOutputs(
  projectId: string | number,
  wfUid: string,
) {
  return clientFetch<DownstreamOutputsListResponse>(
    `${basePath(projectId)}/${wfUid}/outputs`,
  )
}

export function getDownstreamNodeArtifactUrl(
  projectId: string | number,
  wfUid: string,
  nodeId: string,
  format: 'png' | 'svg' = 'png',
  download: boolean = false,
  cacheKey?: string | null,
) {
  const params = new URLSearchParams({
    format,
    download: String(download),
  })
  if (cacheKey) params.set('v', cacheKey)
  return `${API_BASE}${basePath(projectId)}/${wfUid}/nodes/${encodeURIComponent(nodeId)}/artifact?${params.toString()}`
}

function encodeOutputPath(relPath: string): string {
  return relPath
    .split('/')
    .map((part) => encodeURIComponent(part))
    .join('/')
}

export function getDownstreamOutputFileUrl(
  projectId: string | number,
  wfUid: string,
  relPath: string,
  download: boolean = false,
) {
  return `${API_BASE}${basePath(projectId)}/${wfUid}/outputs/${encodeOutputPath(relPath)}?download=${String(download)}`
}

export async function getDownstreamOutputFileContent(
  projectId: string | number,
  wfUid: string,
  relPath: string,
): Promise<string> {
  const response = await clientFetch(
    `${basePath(projectId)}/${wfUid}/outputs/${encodeOutputPath(relPath)}`,
    {
      params: { download: 'false' },
      raw: true,
    },
  )
  return response.text()
}

export async function getDownstreamOutputFileBlobUrl(
  projectId: string | number,
  wfUid: string,
  relPath: string,
): Promise<string> {
  const response = await clientFetch(
    `${basePath(projectId)}/${wfUid}/outputs/${encodeOutputPath(relPath)}`,
    {
      params: { download: 'false' },
      raw: true,
    },
  )
  const blob = await response.blob()
  return URL.createObjectURL(blob)
}

export async function downloadDownstreamExport(
  projectId: string | number,
  wfUid: string,
  options: { includeData: boolean; maxDataMb: number },
): Promise<{ blob: Blob; filename: string }> {
  const response = await clientFetch(`${basePath(projectId)}/${wfUid}/export`, {
    params: {
      include_data: String(options.includeData),
      max_data_mb: String(options.maxDataMb),
    },
    raw: true,
  })
  const disposition = response.headers.get('content-disposition') ?? ''
  const utf8Match = /filename\*=UTF-8''([^;]+)/i.exec(disposition)
  const asciiMatch = /filename="([^"]+)"/i.exec(disposition)
  const rawName = utf8Match?.[1]
    ? decodeURIComponent(utf8Match[1])
    : asciiMatch?.[1]
  const blob = await response.blob()
  return {
    blob,
    filename: rawName || 'downstream-workflow-export.zip',
  }
}
