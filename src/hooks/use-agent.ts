'use client'

import {
  useInfiniteQuery,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useEffect } from 'react'
import { toast } from 'sonner'
import {
  type AgentScope,
  cancelAgentRun,
  createAgentRun,
  createAgentSession,
  deleteAgentSession,
  getAgentEvents,
  getAgentMessages,
  getAgentRun,
  getAgentSession,
  getAgentSessionRuns,
  getAgentSessions,
  pauseSessionAutoExecutions,
  resumeAgentRun,
  retryAgentRun,
  streamAgentEvents,
  submitAgentInput,
  updateAgentSession,
} from '@/app/actions/agent'
import type { Locale } from '@/i18n/config'
import { ClientApiError } from '@/lib/api-client'
import { invalidateAndBroadcast } from '@/lib/cache-sync'
import {
  agentArtifactQueryKeys,
  agentQueryKeys,
  databaseQueryKeys,
  downstreamQueryKeys,
  libraryQueryKeys,
  projectQueryKeys,
  sampleQueryKeys,
  toolQueryKeys,
  workflowQueryKeys,
} from '@/lib/query-keys'
import { readSseStream } from '@/lib/sse'
import type {
  AgentEvent,
  AgentEventType,
  AgentImagePart,
  AgentMessage,
  AgentName,
  AgentPDFPart,
  AgentRun,
  AgentSession,
  AgentSessionPage,
  AgentStatus,
  AgentWorkflowNodeReference,
} from '@/types/agent'
import { STREAMING_AGENT_STATUSES } from '@/types/agent'

export function useInfiniteAgentSessions(scope: AgentScope, limit = 8) {
  return useInfiniteQuery<AgentSessionPage>({
    queryKey: agentQueryKeys.list(scope, limit),
    queryFn: ({ pageParam }) =>
      getAgentSessions(scope, pageParam as string | null, limit),
    initialPageParam: null,
    getNextPageParam: (page) =>
      page.has_more ? (page.next_cursor ?? undefined) : undefined,
    refetchOnWindowFocus: true,
  })
}

export function useAgentSession(sessionId: string | null) {
  return useQuery({
    queryKey: agentQueryKeys.session(sessionId ?? ''),
    queryFn: () => getAgentSession(sessionId ?? ''),
    enabled: Boolean(sessionId),
    staleTime: 10_000,
    refetchOnWindowFocus: true,
    refetchInterval: (query) =>
      query.state.data?.has_waiting_execution ? 4000 : false,
  })
}

export function useAgentMessages(sessionId: string | null) {
  return useQuery({
    queryKey: agentQueryKeys.messages(sessionId ?? ''),
    queryFn: () => getAgentMessages(sessionId ?? ''),
    enabled: Boolean(sessionId),
    staleTime: 10_000,
    refetchOnWindowFocus: true,
  })
}

export function useAgentSessionRuns(
  sessionId: string | null,
  pollForWakeup = false,
) {
  const queryClient = useQueryClient()
  const id = sessionId ?? ''
  const queryKey = agentQueryKeys.runs(id)
  return useQuery({
    queryKey,
    queryFn: async () => {
      const runs = await getAgentSessionRuns(id)
      const previous = queryClient.getQueryData<AgentRun[]>(queryKey)?.at(-1)
      const latest = runs.at(-1)
      // A continuation may finish between polls, before we can subscribe to its SSE.
      if (previous && latest && previous.uid !== latest.uid) {
        void queryClient.invalidateQueries({
          queryKey: agentQueryKeys.messages(id),
        })
        void queryClient.invalidateQueries({
          queryKey: agentQueryKeys.session(id),
        })
        void queryClient.invalidateQueries({ queryKey: agentQueryKeys.lists() })
        if (!STREAMING_AGENT_STATUSES.includes(latest.status)) {
          void queryClient.prefetchQuery({
            queryKey: agentQueryKeys.events(latest.uid),
            queryFn: async () => {
              const events = await getAgentEvents(latest.uid)
              for (const event of events) {
                if (event.event_type === 'resource.changed')
                  invalidateResource(queryClient, event)
              }
              return events
            },
          })
        }
      }
      return runs
    },
    enabled: Boolean(sessionId),
    staleTime: 10_000,
    refetchOnWindowFocus: true,
    refetchInterval: pollForWakeup ? 4000 : false,
  })
}

export function usePauseSessionAutoExecutions() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: pauseSessionAutoExecutions,
    onSuccess: (_, sessionId) => {
      void queryClient.invalidateQueries({
        queryKey: agentQueryKeys.session(sessionId),
      })
      void queryClient.invalidateQueries({
        queryKey: agentQueryKeys.runs(sessionId),
      })
    },
  })
}

export function useAgentRunEventHistory(
  runs: AgentRun[],
  streamingRunId: string | null = null,
) {
  const queries = useQueries({
    queries: runs.map((run) => {
      const isTerminal =
        run.status === 'completed' ||
        run.status === 'failed' ||
        run.status === 'cancelled'
      return {
        queryKey: agentQueryKeys.events(run.uid),
        queryFn: () => getAgentEvents(run.uid),
        enabled: run.uid !== streamingRunId,
        staleTime: isTerminal ? Number.POSITIVE_INFINITY : 10_000,
      }
    }),
  })

  return Object.fromEntries(
    runs.map((run, index) => [run.uid, queries[index]?.data ?? []]),
  ) as Record<string, AgentEvent[]>
}

export function useAgentRun(runId: string | null) {
  return useQuery({
    queryKey: agentQueryKeys.run(runId ?? ''),
    queryFn: () => getAgentRun(runId ?? ''),
    enabled: Boolean(runId),
    staleTime: 10_000,
    refetchOnWindowFocus: true,
  })
}

function invalidateResource(
  queryClient: ReturnType<typeof useQueryClient>,
  event: AgentEvent,
) {
  const projectId = String(event.payload.project_id ?? '')
  switch (event.payload.resource) {
    case 'workflow': {
      void invalidateAndBroadcast(queryClient, [
        projectQueryKeys.workflowsAll(projectId),
      ])
      break
    }
    case 'subgraph':
      void invalidateAndBroadcast(queryClient, [
        workflowQueryKeys.all,
        libraryQueryKeys.all,
      ])
      break
    case 'sample':
      void invalidateAndBroadcast(queryClient, [
        sampleQueryKeys.project(projectId),
      ])
      break
    case 'project_documents':
      void invalidateAndBroadcast(queryClient, [
        agentArtifactQueryKeys.project(projectId),
      ])
      break
    case 'project_file_mapping':
      void invalidateAndBroadcast(queryClient, [
        sampleQueryKeys.fileMappingsAll(projectId),
      ])
      break
    case 'tool':
      void invalidateAndBroadcast(queryClient, [
        toolQueryKeys.listAll,
        toolQueryKeys.groupToolsAll,
        toolQueryKeys.searchAll,
        libraryQueryKeys.all,
      ])
      break
    case 'database': {
      const keys: (readonly unknown[])[] = [
        databaseQueryKeys.all,
        libraryQueryKeys.all,
      ]
      if (event.payload.id !== undefined && event.payload.id !== null) {
        keys.push(databaseQueryKeys.detail(Number(event.payload.id)))
      }
      void invalidateAndBroadcast(queryClient, keys)
      break
    }
    case 'downstream_workflow': {
      const keys: (readonly unknown[])[] = [downstreamQueryKeys.list(projectId)]
      if (event.payload.uid) {
        keys.push(
          downstreamQueryKeys.workflow(projectId, String(event.payload.uid)),
        )
      }
      void invalidateAndBroadcast(queryClient, keys)
      break
    }
    default:
      break
  }
}

function mergeEvents(current: AgentEvent[], incoming: AgentEvent[]) {
  const byId = new Map(current.map((event) => [event.id, event]))
  for (const event of incoming) byId.set(event.id, event)
  return [...byId.values()].sort((a, b) => a.id - b.id)
}

const EVENT_TO_RUN_STATUS: Partial<Record<AgentEventType, AgentStatus>> = {
  'run.queued': 'queued',
  'run.started': 'running',
  'run.cancel_requested': 'cancel_requested',
  'run.interrupted': 'waiting_input',
  'run.completed': 'completed',
  'run.failed': 'failed',
  'run.cancelled': 'cancelled',
}

const STREAM_END_EVENT_TYPES = new Set<AgentEventType>([
  'run.completed',
  'run.failed',
  'run.cancelled',
  'run.interrupted',
])

function scheduleAgentReconnect(callback: () => void, delayMs: number) {
  const timer = setTimeout(callback, delayMs)
  return () => clearTimeout(timer)
}

export function useAgentRunEvents({
  runId,
  sessionId,
  projectId,
}: {
  runId: string | null
  sessionId: string | null
  projectId?: number | null
}) {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!runId) return undefined

    const controller = new AbortController()
    let cancelReconnect: () => void = () => undefined
    const cachedEvents =
      queryClient.getQueryData<AgentEvent[]>(agentQueryKeys.events(runId)) ?? []
    let cursor =
      cachedEvents.length > 0
        ? Math.max(...cachedEvents.map((event) => event.id))
        : 0
    let hasSettled = false
    let retryDelayMs = 1_500

    const accept = (incoming: AgentEvent[]) => {
      const fresh = incoming.filter((event) => event.id > cursor)
      if (fresh.length === 0) return

      cursor = Math.max(cursor, ...fresh.map((event) => event.id))
      retryDelayMs = 1_500
      queryClient.setQueryData<AgentEvent[]>(
        agentQueryKeys.events(runId),
        (current = []) => mergeEvents(current, fresh),
      )

      for (const event of fresh) {
        if (
          event.event_type === 'run.progress' &&
          event.payload.kind === 'error' &&
          typeof event.payload.message === 'string'
        ) {
          toast.error(event.payload.message, { id: `${runId}:${event.id}` })
        }
        if (event.event_type === 'resource.changed') {
          invalidateResource(queryClient, event)
        }
        if (
          event.event_type === 'run.progress' &&
          event.payload.kind === 'workflow_manager_action' &&
          event.payload.manager === 'subgraph' &&
          event.payload.action === 'create' &&
          event.payload.status === 'completed'
        ) {
          void invalidateAndBroadcast(queryClient, [workflowQueryKeys.all])
        }
      }

      if (sessionId) {
        const queuedMessageIds = fresh
          .filter(
            (event) =>
              event.event_type === 'run.input_queued' &&
              typeof event.payload.message_uid === 'string',
          )
          .map((event) => event.payload.message_uid as string)
        if (queuedMessageIds.length > 0) {
          const cachedMessages =
            queryClient.getQueryData<AgentMessage[]>(
              agentQueryKeys.messages(sessionId),
            ) ?? []
          const knownIds = new Set(cachedMessages.map((message) => message.uid))
          if (queuedMessageIds.some((id) => !knownIds.has(id))) {
            queryClient.invalidateQueries({
              queryKey: agentQueryKeys.messages(sessionId),
            })
          }
        }
      }

      const latestStatusEvent = fresh.findLast(
        (event) => event.event_type in EVENT_TO_RUN_STATUS,
      )
      const sawStreamEnd = fresh.some((event) =>
        STREAM_END_EVENT_TYPES.has(event.event_type),
      )
      if (sawStreamEnd) hasSettled = true

      const cachedRun = queryClient.getQueryData<AgentRun>(
        agentQueryKeys.run(runId),
      )
      const statusChanged =
        latestStatusEvent !== undefined &&
        EVENT_TO_RUN_STATUS[latestStatusEvent.event_type] !== cachedRun?.status
      const agentChanged =
        typeof latestStatusEvent?.payload.agent_name === 'string' &&
        cachedRun !== undefined &&
        latestStatusEvent.payload.agent_name !== cachedRun.agent_name

      if (statusChanged || agentChanged || sawStreamEnd) {
        queryClient.invalidateQueries({ queryKey: agentQueryKeys.run(runId) })
        if (sessionId) {
          queryClient.invalidateQueries({
            queryKey: agentQueryKeys.runs(sessionId),
          })
          queryClient.invalidateQueries({
            queryKey: agentQueryKeys.session(sessionId),
          })
        }
      }

      if (sawStreamEnd) {
        const endKeys: (readonly unknown[])[] = [
          agentQueryKeys.lists(),
          agentArtifactQueryKeys.run(runId),
        ]
        if (sessionId) {
          endKeys.push(agentQueryKeys.messages(sessionId))
        }
        if (projectId !== null && projectId !== undefined) {
          endKeys.push(agentArtifactQueryKeys.project(String(projectId)))
        }
        void invalidateAndBroadcast(queryClient, endKeys)
      }
    }

    const connect = async () => {
      try {
        const response = await streamAgentEvents(
          runId,
          cursor,
          controller.signal,
        )
        if (response.body) {
          await readSseStream(response, controller.signal, (frames) => {
            const parsed: AgentEvent[] = []
            for (const frame of frames) {
              if (frame.data) {
                parsed.push(JSON.parse(frame.data) as AgentEvent)
              }
            }
            if (parsed.length > 0) accept(parsed)
          })
        }
      } catch (error) {
        if (controller.signal.aborted) return
        console.error('Agent event stream failed', error)
        if (
          error instanceof ClientApiError &&
          [401, 403, 404].includes(error.status)
        ) {
          return
        }
      }

      if (!controller.signal.aborted && !hasSettled) {
        queryClient.invalidateQueries({ queryKey: agentQueryKeys.run(runId) })
        const delay = retryDelayMs
        retryDelayMs = Math.min(10_000, retryDelayMs * 2)
        cancelReconnect()
        cancelReconnect = scheduleAgentReconnect(() => void connect(), delay)
      }
    }

    void connect()
    return () => {
      controller.abort()
      cancelReconnect()
      if (!hasSettled) {
        queryClient.invalidateQueries({
          queryKey: agentQueryKeys.events(runId),
          refetchType: 'none',
        })
      }
    }
  }, [projectId, queryClient, runId, sessionId])
}

function syncRunStarted(
  queryClient: ReturnType<typeof useQueryClient>,
  run: AgentRun,
) {
  queryClient.setQueryData(agentQueryKeys.run(run.uid), run)
  queryClient.setQueryData<AgentSession>(
    agentQueryKeys.session(run.session_uid),
    (current) => (current ? { ...current, latest_run: run } : current),
  )
  queryClient.setQueryData<AgentRun[]>(
    agentQueryKeys.runs(run.session_uid),
    (current) => {
      if (!current) return [run]
      return current.some((item) => item.uid === run.uid)
        ? current.map((item) => (item.uid === run.uid ? run : item))
        : [...current, run]
    },
  )
  void queryClient.invalidateQueries({
    queryKey: agentQueryKeys.events(run.uid),
    refetchType: 'none',
  })
  void invalidateAndBroadcast(queryClient, [
    agentQueryKeys.lists(),
    agentQueryKeys.sessionRoot(run.session_uid),
  ])
}

export function useCreateAgentSession() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createAgentSession,
    onSuccess: (session) => {
      queryClient.setQueryData(agentQueryKeys.session(session.uid), session)
      queryClient.setQueryData<AgentRun[]>(agentQueryKeys.runs(session.uid), [])
      queryClient.setQueryData<AgentMessage[]>(
        agentQueryKeys.messages(session.uid),
        [],
      )
      void invalidateAndBroadcast(queryClient, [agentQueryKeys.lists()])
    },
  })
}

export function useUpdateAgentSession() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ sessionId, title }: { sessionId: string; title: string }) =>
      updateAgentSession(sessionId, title),
    onSuccess: (session) => {
      void invalidateAndBroadcast(queryClient, [
        agentQueryKeys.lists(),
        agentQueryKeys.session(session.uid),
      ])
    },
  })
}

export function useDeleteAgentSession() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: deleteAgentSession,
    onSuccess: () =>
      invalidateAndBroadcast(queryClient, [agentQueryKeys.lists()]),
  })
}

export function useCreateAgentRun() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      sessionId,
      agentName,
      text,
      language,
      sourceRunUid,
      images,
      pdfs,
      node,
      downstreamWorkflowUid,
      workflowUid,
      retryOfUid,
    }: {
      sessionId: string
      agentName: AgentName
      text: string
      language: Locale
      sourceRunUid?: string
      images?: AgentImagePart[]
      pdfs?: AgentPDFPart[]
      node?: AgentWorkflowNodeReference
      downstreamWorkflowUid?: string
      workflowUid?: string
      retryOfUid?: string
    }) =>
      createAgentRun(
        sessionId,
        agentName,
        text,
        language,
        sourceRunUid,
        images,
        pdfs,
        node,
        downstreamWorkflowUid,
        workflowUid,
        retryOfUid,
      ),
    onSuccess: (run) => syncRunStarted(queryClient, run),
  })
}

export function useSubmitAgentInput() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      runId,
      messageUid,
      text,
    }: {
      runId: string
      messageUid: string
      text: string
    }) => submitAgentInput(runId, messageUid, text),
    onSuccess: (message) =>
      queryClient.invalidateQueries({
        queryKey: agentQueryKeys.messages(message.session_uid),
      }),
  })
}

export function useResumeAgentRun() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      runId,
      approved,
      language,
      feedback,
    }: {
      runId: string
      approved: boolean
      language: Locale
      feedback?: string
    }) => resumeAgentRun(runId, approved, language, feedback),
    onSuccess: (run) => syncRunStarted(queryClient, run),
  })
}

export function useCancelAgentRun() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: cancelAgentRun,
    onSuccess: (run) => {
      queryClient.setQueryData(agentQueryKeys.run(run.uid), run)
      void invalidateAndBroadcast(queryClient, [
        agentQueryKeys.lists(),
        agentQueryKeys.session(run.session_uid),
        agentQueryKeys.runs(run.session_uid),
      ])
    },
  })
}

export function useRetryAgentRun() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ runId, language }: { runId: string; language: Locale }) =>
      retryAgentRun(runId, language),
    onSuccess: (run) => syncRunStarted(queryClient, run),
  })
}
