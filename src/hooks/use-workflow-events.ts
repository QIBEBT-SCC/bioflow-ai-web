'use client'

import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { applyMonitorPatch } from '@/lib/monitor-patch'
import { monitorQueryKeys, nodeRunQueryKeys } from '@/lib/query-keys'

/** One connection per active view. Re-read authorized snapshots after each reconnect. */
export function useWorkflowEvents(
  enabled: boolean,
  task?: { uid: string; run_uid: string },
) {
  const client = useQueryClient()
  const uid = task?.uid
  const runUid = task?.run_uid
  useEffect(() => {
    if (!enabled) return
    const queryKey = uid ? nodeRunQueryKeys.detail(uid) : monitorQueryKeys.all
    const url = runUid
      ? `/api/v2/runs/events?run_uid=${encodeURIComponent(runUid)}&node_uid=${encodeURIComponent(uid ?? '')}`
      : '/api/v2/runs/events?patches=true'
    let source: EventSource | undefined
    let fallback: number | undefined
    let retry: number | undefined
    let timer: number | undefined
    let dirty = false
    let disposed = false
    const active = () => !disposed && !document.hidden

    // Bound refresh frequency and preserve a trailing update if a request is still in flight.
    function refresh() {
      if (!active()) return
      dirty = true
      if (timer !== undefined) return
      timer = window.setTimeout(
        async () => {
          dirty = false
          if (active())
            await client.invalidateQueries({
              queryKey,
              exact: Boolean(uid),
              // Settled task snapshots are immutable within a generation.
              predicate: (query) =>
                uid !== undefined ||
                query.queryKey[1] !== 'tasks' ||
                query.queryKey[4] !== true,
            })
          timer = undefined
          if (dirty) refresh()
        },
        uid ? 300 : 1500,
      )
    }

    function poll() {
      if (active() && fallback === undefined)
        fallback = window.setInterval(refresh, uid ? 3000 : 10000)
    }

    function connect() {
      if (!active()) return
      poll()
      if (typeof EventSource === 'undefined') return
      source = new EventSource(url, { withCredentials: true })
      source.addEventListener('refresh', () => {
        window.clearInterval(fallback)
        fallback = undefined
        refresh()
      })
      if (!uid)
        source.addEventListener('monitor_patch', (event) => {
          if (!active()) return
          try {
            applyMonitorPatch(
              client,
              JSON.parse((event as MessageEvent<string>).data),
              active,
            )
          } catch {
            refresh()
          }
        })
      source.onerror = () => {
        poll()
        if (source?.readyState === EventSource.CLOSED)
          retry = window.setTimeout(connect, 15000)
      }
    }
    function disconnect() {
      source?.close()
      window.clearInterval(fallback)
      window.clearTimeout(timer)
      window.clearTimeout(retry)
      source = undefined
      fallback = timer = retry = undefined
    }
    function visibilityChanged() {
      if (document.hidden) disconnect()
      else connect()
    }
    connect()
    document.addEventListener('visibilitychange', visibilityChanged)
    return () => {
      disposed = true
      document.removeEventListener('visibilitychange', visibilityChanged)
      disconnect()
    }
  }, [client, enabled, runUid, uid])
}
