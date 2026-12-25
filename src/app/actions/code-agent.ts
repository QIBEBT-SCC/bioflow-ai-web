import { clientFetch } from '@/lib/api-client'
import { readSseStream } from '@/lib/sse'
import type { CodeNodeType } from '@/types/code'
import type {
  CodeAgentAvailability,
  CodeAgentBaseline,
  CodeAgentEvent,
  CodeAgentSession,
} from '@/types/code-agent'

const root = '/code-agent'
export const getCodingAvailability = () =>
  clientFetch<CodeAgentAvailability>(`${root}/availability`)
export const createCodingSession = (nodeType: CodeNodeType) =>
  clientFetch<CodeAgentSession>(`${root}/sessions`, {
    method: 'POST',
    body: JSON.stringify({ node_type: nodeType }),
  })
export const getCodingSession = (id: string) =>
  clientFetch<CodeAgentSession>(`${root}/sessions/${id}`)
export const closeCodingSession = (id: string) =>
  clientFetch(`${root}/sessions/${id}`, { method: 'DELETE', keepalive: true })
export const sendCodingTurn = (
  id: string,
  baseline: CodeAgentBaseline,
  prompt: string,
  language: 'zh' | 'en',
) =>
  clientFetch<CodeAgentSession>(`${root}/sessions/${id}/turns`, {
    method: 'POST',
    body: JSON.stringify({ ...baseline, prompt, language }),
  })
export const stopCodingTurn = (id: string) =>
  clientFetch<CodeAgentSession>(`${root}/sessions/${id}/stop`, {
    method: 'POST',
  })
export const decideCodingProposal = (
  id: string,
  proposalId: string,
  decision: 'accept' | 'reject',
  baseline: CodeAgentBaseline,
) =>
  clientFetch<CodeAgentSession>(
    `${root}/sessions/${id}/proposals/${proposalId}`,
    { method: 'POST', body: JSON.stringify({ ...baseline, decision }) },
  )

export async function streamCodingEvents(
  id: string,
  cursor: string,
  signal: AbortSignal,
  onEvent: (event: CodeAgentEvent) => void,
) {
  const response = await clientFetch(`${root}/sessions/${id}/events`, {
    raw: true,
    signal,
    params: { after: cursor },
  })
  if (!response.body) throw new Error('Empty event stream')
  await readSseStream(response, signal, (frames) => {
    for (const frame of frames) {
      if (frame.data) onEvent(JSON.parse(frame.data) as CodeAgentEvent)
    }
  })
}
