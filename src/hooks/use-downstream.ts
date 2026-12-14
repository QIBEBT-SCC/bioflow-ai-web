import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  createDownstreamWorkflow,
  deleteDownstreamWorkflow,
  executeDownstreamWorkflow,
  getDownstreamAvailableInputs,
  getDownstreamNodeLog,
  getDownstreamNodeTable,
  getDownstreamWorkflow,
  listDownstreamOutputs,
  listDownstreamRuns,
  listDownstreamWorkflows,
  patchDownstreamLayout,
  patchDownstreamNode,
  replaceDownstreamWorkflow,
  streamDownstreamEvents,
  syncDownstreamEnv,
} from '@/app/actions/downstream'
import { broadcastInvalidate, invalidateAndBroadcast } from '@/lib/cache-sync'
import { appendLogChunk } from '@/lib/log-buffer'
import { downstreamQueryKeys } from '@/lib/query-keys'
import { type ParsedSseFrame, readSseStream } from '@/lib/sse'
import type {
  DownstreamExecuteRequest,
  DownstreamNodePatch,
  DownstreamNodePosition,
  DownstreamNodeRunStatus,
  DownstreamWorkflowCreate,
  DownstreamWorkflowDetail,
  DownstreamWorkflowReplace,
} from '@/types/downstream'

export function useDownstreamWorkflows(
  projectId: string | number,
  enabled = true,
) {
  return useQuery({
    queryKey: downstreamQueryKeys.list(projectId),
    queryFn: () => listDownstreamWorkflows(projectId),
    enabled: Boolean(projectId) && enabled,
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  })
}

export function useDownstreamWorkflow(
  projectId: string | number,
  wfUid: string,
  enabled = true,
) {
  return useQuery({
    queryKey: downstreamQueryKeys.detail(projectId, wfUid),
    queryFn: () => getDownstreamWorkflow(projectId, wfUid),
    enabled: Boolean(projectId && wfUid) && enabled,
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  })
}

export function useDownstreamAvailableInputs(
  projectId: string | number,
  enabled = true,
) {
  return useQuery({
    queryKey: downstreamQueryKeys.availableInputs(projectId),
    queryFn: () => getDownstreamAvailableInputs(projectId),
    enabled: Boolean(projectId) && enabled,
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  })
}

export function useDownstreamRuns(
  projectId: string | number,
  wfUid: string,
  enabled = true,
) {
  return useQuery({
    queryKey: downstreamQueryKeys.runs(projectId, wfUid),
    queryFn: () => listDownstreamRuns(projectId, wfUid),
    enabled: Boolean(projectId && wfUid) && enabled,
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  })
}

export function useDownstreamNodeLog(
  projectId: string | number,
  wfUid: string,
  runUid: string | null,
  nodeId: string | null,
  options?: { enabled?: boolean; isStreaming?: boolean },
) {
  const enabled = options?.enabled ?? true
  const isStreaming = options?.isStreaming ?? false
  const targetKey = `${projectId}:${wfUid}:${runUid ?? ''}:${nodeId ?? ''}`

  const initialQuery = useQuery({
    queryKey: downstreamQueryKeys.nodeLog(
      projectId,
      wfUid,
      runUid ?? '',
      nodeId ?? '',
    ),
    queryFn: () =>
      getDownstreamNodeLog(projectId, wfUid, runUid ?? '', nodeId ?? ''),
    enabled: Boolean(projectId && wfUid && runUid && nodeId) && enabled,
    staleTime: 5_000,
    refetchOnWindowFocus: !isStreaming,
  })

  const [tailState, setTailState] = useState<{
    key: string
    updatedAt: number
    content: string
    offset: number
    truncated: boolean
  } | null>(null)
  const tailStateRef = useRef(tailState)
  tailStateRef.current = tailState
  const wasStreamingRef = useRef(false)

  const initialData = initialQuery.data
  const initialOffset = initialData?.offset
  const initialUpdatedAt = initialQuery.dataUpdatedAt

  useEffect(() => {
    const canPoll =
      Boolean(projectId && wfUid && runUid && nodeId) &&
      enabled &&
      initialOffset !== undefined
    const justStopped = wasStreamingRef.current && !isStreaming
    wasStreamingRef.current = isStreaming

    if (!canPoll || (!isStreaming && !justStopped)) return

    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout> | null = null
    const activeTail =
      tailStateRef.current?.key === targetKey &&
      tailStateRef.current.updatedAt === initialUpdatedAt
        ? tailStateRef.current
        : null
    let currentOffset = activeTail ? activeTail.offset : initialOffset

    const pollOnce = async () => {
      try {
        const delta = await getDownstreamNodeLog(
          projectId,
          wfUid,
          runUid ?? '',
          nodeId ?? '',
          { offset: currentOffset, signal: controller.signal },
        )
        if (controller.signal.aborted) return

        const rotated = (delta.start_offset ?? 0) === 0 && currentOffset > 0
        if (rotated || delta.content) {
          setTailState((prev) => {
            const matchingPrev =
              prev?.key === targetKey && prev.updatedAt === initialUpdatedAt
                ? prev
                : null
            const baseContent = matchingPrev
              ? matchingPrev.content
              : (initialData?.content ?? '')
            const baseTruncated = matchingPrev
              ? matchingPrev.truncated
              : Boolean(initialData?.truncated)
            const next = rotated
              ? appendLogChunk('', delta.content)
              : appendLogChunk(baseContent, delta.content)
            return {
              key: targetKey,
              updatedAt: initialUpdatedAt,
              content: next.content,
              offset: delta.offset,
              truncated: rotated
                ? Boolean(delta.truncated) || next.trimmed
                : baseTruncated || next.trimmed,
            }
          })
        }
        currentOffset = delta.offset
      } catch {
        // Ignore abort or transient errors; next tick retries.
      }

      if (!controller.signal.aborted && isStreaming) {
        timer = setTimeout(() => {
          void pollOnce()
        }, 1_500)
      }
    }

    if (justStopped) {
      void pollOnce()
    } else {
      timer = setTimeout(() => {
        void pollOnce()
      }, 1_500)
    }

    return () => {
      controller.abort()
      if (timer !== null) clearTimeout(timer)
    }
  }, [
    projectId,
    wfUid,
    runUid,
    nodeId,
    targetKey,
    enabled,
    isStreaming,
    initialOffset,
    initialUpdatedAt,
    initialData?.content,
    initialData?.truncated,
  ])

  const data = useMemo(() => {
    if (!initialData) return undefined
    if (
      tailState?.key === targetKey &&
      tailState.updatedAt === initialUpdatedAt
    ) {
      return {
        ...initialData,
        content: tailState.content,
        offset: tailState.offset,
        truncated: tailState.truncated,
      }
    }
    return initialData
  }, [initialData, initialUpdatedAt, tailState, targetKey])

  return {
    data,
    isLoading: initialQuery.isLoading,
    error: initialQuery.error,
  }
}

export function useDownstreamOutputs(
  projectId: string | number,
  wfUid: string,
  enabled = true,
) {
  return useQuery({
    queryKey: downstreamQueryKeys.outputs(projectId, wfUid),
    queryFn: () => listDownstreamOutputs(projectId, wfUid),
    enabled: Boolean(projectId && wfUid) && enabled,
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  })
}

export function useDownstreamNodeTablePreview(
  projectId: string | number,
  wfUid: string,
  nodeId: string,
  cacheKey: string,
  enabled = true,
) {
  return useQuery({
    queryKey: downstreamQueryKeys.nodeTablePreview(
      projectId,
      wfUid,
      nodeId,
      cacheKey,
    ),
    queryFn: ({ signal }) =>
      getDownstreamNodeTable(projectId, wfUid, nodeId, 0, 5, signal),
    enabled: Boolean(projectId && wfUid && nodeId) && enabled,
    staleTime: 60_000,
    retry: false,
  })
}

export function useCreateDownstreamWorkflow(projectId: string | number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: DownstreamWorkflowCreate) =>
      createDownstreamWorkflow(projectId, data),
    onSuccess: () => {
      void invalidateAndBroadcast(queryClient, [
        downstreamQueryKeys.list(projectId),
      ])
    },
  })
}

export function useDeleteDownstreamWorkflow(projectId: string | number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (wfUid: string) => deleteDownstreamWorkflow(projectId, wfUid),
    onSuccess: (_data, wfUid) => {
      queryClient.removeQueries({
        queryKey: downstreamQueryKeys.workflow(projectId, wfUid),
      })
      void invalidateAndBroadcast(queryClient, [
        downstreamQueryKeys.list(projectId),
      ])
    },
  })
}

export function useReplaceDownstreamWorkflow(
  projectId: string | number,
  wfUid: string,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      data,
      ifMatch,
    }: {
      data: DownstreamWorkflowReplace
      ifMatch: string
    }) => replaceDownstreamWorkflow(projectId, wfUid, data, ifMatch),
    onSuccess: (updated) => {
      queryClient.setQueryData(
        downstreamQueryKeys.detail(projectId, wfUid),
        updated,
      )
      broadcastInvalidate(downstreamQueryKeys.detail(projectId, wfUid))
      void invalidateAndBroadcast(queryClient, [
        downstreamQueryKeys.list(projectId),
      ])
    },
  })
}

export function usePatchDownstreamNode(
  projectId: string | number,
  wfUid: string,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      nodeId,
      patch,
      ifMatch,
    }: {
      nodeId: string
      patch: DownstreamNodePatch
      ifMatch: string
    }) => patchDownstreamNode(projectId, wfUid, nodeId, patch, ifMatch),
    onSuccess: () => {
      void invalidateAndBroadcast(queryClient, [
        downstreamQueryKeys.detail(projectId, wfUid),
      ])
    },
  })
}

export function usePatchDownstreamLayout(
  projectId: string | number,
  wfUid: string,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (uiLayout: Record<string, DownstreamNodePosition>) =>
      patchDownstreamLayout(projectId, wfUid, uiLayout),
    onSuccess: (savedLayout) => {
      queryClient.setQueryData<DownstreamWorkflowDetail>(
        downstreamQueryKeys.detail(projectId, wfUid),
        (prev) => (prev ? { ...prev, ui_layout: savedLayout } : prev),
      )
    },
  })
}

export function useSyncDownstreamEnv(
  projectId: string | number,
  wfUid: string,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (force: boolean = true) =>
      syncDownstreamEnv(projectId, wfUid, force),
    onSuccess: () => {
      void invalidateAndBroadcast(queryClient, [
        downstreamQueryKeys.detail(projectId, wfUid),
      ])
    },
  })
}

export function useExecuteDownstreamWorkflow(
  projectId: string | number,
  wfUid: string,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (request: DownstreamExecuteRequest) =>
      executeDownstreamWorkflow(projectId, wfUid, request),
    onSuccess: () => {
      void invalidateAndBroadcast(queryClient, [
        downstreamQueryKeys.detail(projectId, wfUid),
        downstreamQueryKeys.runs(projectId, wfUid),
        downstreamQueryKeys.list(projectId),
      ])
    },
  })
}

const NODE_STATUS_EVENTS: Partial<Record<string, DownstreamNodeRunStatus>> = {
  node_started: 'running',
  node_succeeded: 'succeeded',
  node_cached: 'cached',
  node_failed: 'failed',
  node_cancelled: 'cancelled',
}

export function useDownstreamEvents(
  projectId: string | number,
  wfUid: string,
  enabled = true,
) {
  const queryClient = useQueryClient()
  const [liveNodeStatuses, setLiveNodeStatuses] = useState<
    Record<string, DownstreamNodeRunStatus>
  >({})
  const [liveRunning, setLiveRunning] = useState(false)

  useEffect(() => {
    if (!enabled || !projectId || !wfUid) return undefined

    const controller = new AbortController()
    let cancelRetry: () => void = () => {}
    let nodeDebounceTimer: ReturnType<typeof setTimeout> | null = null
    let hasConnectedOnce = false
    let lastId = '$'
    let retryDelayMs = 1_500

    const clearPendingNodeInvalidation = () => {
      if (nodeDebounceTimer !== null) {
        clearTimeout(nodeDebounceTimer)
        nodeDebounceTimer = null
      }
    }

    const invalidateAll = () => {
      clearPendingNodeInvalidation()
      void queryClient.invalidateQueries({
        queryKey: downstreamQueryKeys.workflow(projectId, wfUid),
      })
      void queryClient.invalidateQueries({
        queryKey: downstreamQueryKeys.list(projectId),
      })
    }

    const scheduleNodeInvalidation = () => {
      if (nodeDebounceTimer !== null) return
      nodeDebounceTimer = setTimeout(() => {
        nodeDebounceTimer = null
        void queryClient.invalidateQueries({
          queryKey: downstreamQueryKeys.detail(projectId, wfUid),
        })
        void queryClient.invalidateQueries({
          queryKey: downstreamQueryKeys.outputs(projectId, wfUid),
        })
        void queryClient.invalidateQueries({
          queryKey: downstreamQueryKeys.logsPrefix(projectId, wfUid),
        })
      }, 350)
    }

    const handleFrame = (frame: ParsedSseFrame) => {
      if (frame.id) lastId = frame.id
      if (!frame.event) return

      let payload: Record<string, unknown> = {}
      if (frame.data) {
        try {
          payload = JSON.parse(frame.data) as Record<string, unknown>
        } catch {
          payload = {}
        }
      }

      if (frame.event === 'run_started') {
        setLiveRunning(true)
        setLiveNodeStatuses({})
        invalidateAll()
        return
      }

      if (frame.event === 'run_finished') {
        setLiveRunning(false)
        setLiveNodeStatuses({})
        invalidateAll()
        broadcastInvalidate(
          downstreamQueryKeys.list(projectId),
          downstreamQueryKeys.workflow(projectId, wfUid),
        )
        return
      }

      if (
        frame.event === 'workspace_changed' ||
        frame.event === 'agent_step_updated'
      ) {
        invalidateAll()
        if (frame.event === 'workspace_changed') {
          broadcastInvalidate(
            downstreamQueryKeys.list(projectId),
            downstreamQueryKeys.workflow(projectId, wfUid),
          )
        }
        return
      }

      const nodeStatus = NODE_STATUS_EVENTS[frame.event]
      const nodeId =
        typeof payload.node_id === 'string' ? payload.node_id : null
      if (nodeStatus && nodeId) {
        setLiveNodeStatuses((current) => ({
          ...current,
          [nodeId]: nodeStatus,
        }))
        if (nodeStatus !== 'running') {
          scheduleNodeInvalidation()
        }
      }
    }

    const scheduleReconnect = () => {
      if (controller.signal.aborted) return
      const timer = setTimeout(() => {
        void connect()
      }, retryDelayMs)
      retryDelayMs = Math.min(retryDelayMs * 2, 12_000)
      cancelRetry = () => clearTimeout(timer)
    }

    const connect = async () => {
      try {
        const response = await streamDownstreamEvents(
          projectId,
          wfUid,
          lastId,
          controller.signal,
        )
        if (!response.body) {
          scheduleReconnect()
          return
        }
        if (hasConnectedOnce) {
          invalidateAll()
        }
        hasConnectedOnce = true
        retryDelayMs = 1_500
        await readSseStream(response, controller.signal, (frames) => {
          for (const frame of frames) handleFrame(frame)
        })
        if (!controller.signal.aborted) scheduleReconnect()
      } catch {
        if (!controller.signal.aborted) scheduleReconnect()
      }
    }

    void connect()

    return () => {
      controller.abort()
      cancelRetry()
      clearPendingNodeInvalidation()
    }
  }, [projectId, wfUid, enabled, queryClient])

  return { liveNodeStatuses, liveRunning }
}
