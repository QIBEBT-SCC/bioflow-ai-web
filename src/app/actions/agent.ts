import type { TablePreviewSource } from '@/components/project/run/table-preview'
import type { Locale } from '@/i18n/config'
import { clientFetch } from '@/lib/api-client'
import type {
  AgentEvent,
  AgentFileReferencePart,
  AgentImagePart,
  AgentMessage,
  AgentName,
  AgentPDFPart,
  AgentRun,
  AgentSession,
  AgentSessionPage,
  AgentWorkflowNodeReference,
} from '@/types/agent'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? '/api/v1'

function messageFilePath(projectId: string, messageUid: string, refId: string) {
  return `/projects/${projectId}/agent-files/messages/${messageUid}/${refId}`
}

export function getMessageFileUrl(
  projectId: string,
  messageUid: string,
  refId: string,
  mode: 'preview' | 'thumbnail' | 'download' = 'preview',
) {
  return `${API_BASE_URL}${messageFilePath(projectId, messageUid, refId)}?mode=${mode}`
}

export async function getMessageFilePreview(
  projectId: string,
  messageUid: string,
  file: AgentFileReferencePart,
  signal: AbortSignal,
) {
  const response = await clientFetch(
    messageFilePath(projectId, messageUid, file.id),
    {
      raw: true,
      params: { mode: 'preview' },
      // Check status before handing the PDF URL to the browser's native viewer.
      headers: file.kind === 'pdf' ? { Range: 'bytes=0-0' } : undefined,
      signal,
    },
  )
  if (file.kind === 'pdf') {
    await response.body?.cancel()
    return ''
  }
  if (file.kind === 'image') return response.blob()
  return response.text()
}

export function createMessageTablePreviewSource(
  projectId: string,
  messageUid: string,
  refId: string,
): TablePreviewSource {
  const key = `${messageFilePath(projectId, messageUid, refId)}/table`
  return {
    key,
    getMeta: (signal) => clientFetch(`${key}/meta`, { method: 'POST', signal }),
    getPage: (query, signal) =>
      clientFetch(`${key}/query`, {
        method: 'POST',
        body: JSON.stringify(query),
        signal,
      }),
    getProfile: (column, filters, signal) =>
      clientFetch(`${key}/profile`, {
        method: 'POST',
        body: JSON.stringify({ column, filters }),
        signal,
      }),
  }
}

export type AgentScope =
  | { scope: 'global'; projectId?: never }
  | { scope: 'project'; projectId: string }

export async function getAgentSessions(
  scope: AgentScope,
  cursor: string | null = null,
  limit: number = 8,
) {
  const params: Record<string, string> = {
    scope: scope.scope,
    limit: String(limit),
  }
  if (scope.projectId) params.project_id = scope.projectId
  if (cursor) params.cursor = cursor
  return await clientFetch<AgentSessionPage>('/agent-sessions', { params })
}

export async function createAgentSession(scope: AgentScope) {
  return await clientFetch<AgentSession>('/agent-sessions', {
    method: 'POST',
    body: JSON.stringify({
      project_id: scope.projectId ? Number(scope.projectId) : null,
    }),
  })
}

export async function getAgentSession(sessionId: string) {
  return await clientFetch<AgentSession>(`/agent-sessions/${sessionId}`)
}

export async function updateAgentSession(sessionId: string, title: string) {
  return await clientFetch<AgentSession>(`/agent-sessions/${sessionId}`, {
    method: 'PATCH',
    body: JSON.stringify({ title }),
  })
}

export async function deleteAgentSession(sessionId: string) {
  await clientFetch(`/agent-sessions/${sessionId}`, { method: 'DELETE' })
}

export async function pauseSessionAutoExecutions(sessionId: string) {
  return clientFetch<{ paused: number }>(
    `/agent-sessions/${sessionId}/pause-auto`,
    {
      method: 'POST',
    },
  )
}

export async function getAgentMessages(sessionId: string) {
  return await clientFetch<AgentMessage[]>(
    `/agent-sessions/${sessionId}/messages`,
  )
}

export async function getAgentSessionRuns(sessionId: string) {
  return await clientFetch<AgentRun[]>(`/agent-sessions/${sessionId}/runs`)
}

export async function createAgentRun(
  sessionId: string,
  agentName: AgentName,
  text: string,
  language?: Locale,
  sourceRunUid?: string,
  images: AgentImagePart[] = [],
  pdfs: AgentPDFPart[] = [],
  node?: AgentWorkflowNodeReference,
  downstreamWorkflowUid?: string,
  workflowUid?: string,
  retryOfUid?: string,
) {
  return await clientFetch<AgentRun>(`/agent-sessions/${sessionId}/runs`, {
    method: 'POST',
    body: JSON.stringify({
      agent_name: agentName,
      text,
      language: language ?? null,
      workflow_uid: workflowUid,
      source_run_uid: sourceRunUid ?? null,
      downstream_workflow_uid: downstreamWorkflowUid ?? null,
      images,
      pdfs,
      node: node ?? null,
      ...(retryOfUid ? { retry_of_uid: retryOfUid } : {}),
    }),
  })
}

export async function getAgentRun(runId: string) {
  return await clientFetch<AgentRun>(`/agent-runs/${runId}`)
}

export async function getAgentEvents(runId: string, afterId: number = 0) {
  return await clientFetch<AgentEvent[]>(`/agent-runs/${runId}/events`, {
    params: { after_id: String(afterId) },
  })
}

export async function streamAgentEvents(
  runId: string,
  afterId: number = 0,
  signal?: AbortSignal,
) {
  return await clientFetch(`/agent-runs/${runId}/stream`, {
    params: { after_id: String(afterId) },
    headers: { Accept: 'text/event-stream' },
    signal,
    raw: true,
  })
}

export async function submitAgentInput(
  runId: string,
  messageUid: string,
  text: string,
) {
  return await clientFetch<AgentMessage>(`/agent-runs/${runId}/inputs`, {
    method: 'POST',
    body: JSON.stringify({ message_uid: messageUid, text }),
  })
}

export async function resumeAgentRun(
  runId: string,
  approved: boolean,
  language?: Locale,
  feedback?: string,
) {
  return await clientFetch<AgentRun>(`/agent-runs/${runId}/resume`, {
    method: 'POST',
    body: JSON.stringify({
      approved,
      language: language ?? null,
      feedback: feedback || null,
    }),
  })
}

export async function cancelAgentRun(runId: string) {
  return await clientFetch<AgentRun>(`/agent-runs/${runId}/cancel`, {
    method: 'POST',
  })
}

export async function retryAgentRun(runId: string, language?: Locale) {
  return await clientFetch<AgentRun>(`/agent-runs/${runId}/retry`, {
    method: 'POST',
    body: JSON.stringify({ language: language ?? null }),
  })
}
