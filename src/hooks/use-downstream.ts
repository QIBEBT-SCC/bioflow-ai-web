import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import {
  createDownstreamWorkflow,
  deleteDownstreamWorkflow,
  executeDownstreamWorkflow,
  getDownstreamAvailableInputs,
  getDownstreamNodeLog,
  getDownstreamNodeTable,
  getDownstreamRun,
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
import { downstreamQueryKeys } from '@/lib/query-keys'
import type {
  DownstreamExecuteRequest,
  DownstreamNodePatch,
  DownstreamNodePosition,
  DownstreamNodeRunStatus,
  DownstreamWorkflowCreate,
  DownstreamWorkflowDetail,
  DownstreamWorkflowReplace,
} from '@/types/downstream'

export { downstreamQueryKeys }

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

export function useDownstreamRun(
  projectId: string | number,
  wfUid: string,
  runUid: string | null,
) {
  return useQuery({
    queryKey: downstreamQueryKeys.run(projectId, wfUid, runUid ?? ''),
    queryFn: () => getDownstreamRun(projectId, wfUid, runUid ?? ''),
    enabled: Boolean(projectId && wfUid && runUid),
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
  return useQuery({
    queryKey: downstreamQueryKeys.nodeLog(
      projectId,
      wfUid,
      runUid ?? '',
      nodeId ?? '',
    ),
    queryFn: () =>
      getDownstreamNodeLog(projectId, wfUid, runUid ?? '', nodeId ?? ''),
    enabled: Boolean(projectId && wfUid && runUid && nodeId) && enabled,
    refetchInterval: isStreaming ? 1_500 : false,
  })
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
        queryKey: downstreamQueryKeys.detail(projectId, wfUid),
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
      void invalidateAndBroadcast(queryClient, [
        downstreamQueryKeys.list(projectId),
        downstreamQueryKeys.detail(projectId, wfUid),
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
      queryClient.invalidateQueries({
        queryKey: downstreamQueryKeys.detail(projectId, wfUid),
      })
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

interface ParsedSseFrame {
  id?: string
  event?: string
  data?: string
}

function parseSseFrames(chunk: string): {
  frames: ParsedSseFrame[]
  remainder: string
} {
  const normalized = chunk.replace(/\r\n/g, '\n')
  const parts = normalized.split('\n\n')
  const remainder = parts.pop() ?? ''
  const frames: ParsedSseFrame[] = []
  for (const rawFrame of parts) {
    if (!rawFrame.trim()) continue
    const frame: ParsedSseFrame = {}
    const dataLines: string[] = []
    for (const line of rawFrame.split('\n')) {
      if (line.startsWith(':')) continue
      if (line.startsWith('id:')) {
        frame.id = line.slice(3).trim()
      } else if (line.startsWith('event:')) {
        frame.event = line.slice(6).trim()
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart())
      }
    }
    if (dataLines.length > 0) {
      frame.data = dataLines.join('\n')
    }
    frames.push(frame)
  }
  return { frames, remainder }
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
        queryKey: downstreamQueryKeys.detail(projectId, wfUid),
      })
      void queryClient.invalidateQueries({
        queryKey: downstreamQueryKeys.runs(projectId, wfUid),
      })
      void queryClient.invalidateQueries({
        queryKey: downstreamQueryKeys.outputs(projectId, wfUid),
      })
      void queryClient.invalidateQueries({
        queryKey: downstreamQueryKeys.logsPrefix(projectId, wfUid),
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
          downstreamQueryKeys.detail(projectId, wfUid),
          downstreamQueryKeys.runs(projectId, wfUid),
          downstreamQueryKeys.outputs(projectId, wfUid),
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
            downstreamQueryKeys.detail(projectId, wfUid),
            downstreamQueryKeys.runs(projectId, wfUid),
            downstreamQueryKeys.outputs(projectId, wfUid),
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
        const reader = response.body?.getReader()
        if (!reader) {
          scheduleReconnect()
          return
        }
        if (hasConnectedOnce) {
          invalidateAll()
        }
        hasConnectedOnce = true
        retryDelayMs = 1_500
        const decoder = new TextDecoder()
        let buffer = ''
        while (!controller.signal.aborted) {
          const { value, done } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          const { frames, remainder } = parseSseFrames(buffer)
          buffer = remainder
          for (const frame of frames) handleFrame(frame)
        }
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
