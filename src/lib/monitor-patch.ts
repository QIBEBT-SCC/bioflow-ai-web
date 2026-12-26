import type { QueryClient } from '@tanstack/react-query'
import {
  HISTORY_LIMIT,
  type TimelineSnapshot,
  type TimelineTask,
} from '@/app/actions/workflow-monitor'
import { monitorQueryKeys } from '@/lib/query-keys'
import {
  type NodeRunRecordV2,
  NodeRunStatusV2,
  type PaginatedWorkflowRunsV2,
  type WorkflowRunStatisticsV2,
  type WorkflowRunSummaryV2,
} from '@/types/workflow-v2'

export interface MonitorPatch {
  changed: string[]
  tasks: TimelineTask[]
  runs: WorkflowRunSummaryV2[]
  statistics: WorkflowRunStatisticsV2 | null
}

export const ACTIVE_NODE_RUN_STATUSES = new Set([
  NodeRunStatusV2.PENDING,
  NodeRunStatusV2.READY,
  NodeRunStatusV2.QUEUED,
  NodeRunStatusV2.RUNNING,
])

function timestamp(task: TimelineTask) {
  return Date.parse(task.end_time ?? task.start_time ?? task.create_time ?? '')
}

function mergeTimeline(
  snapshot: TimelineSnapshot,
  minutes: number,
  changed: Set<string>,
  tasks: TimelineTask[],
) {
  const cutoff = Date.now() - minutes * 60_000
  const active: TimelineTask[] = []
  const history: TimelineTask[] = []
  function add(task: TimelineTask) {
    if (ACTIVE_NODE_RUN_STATUSES.has(task.status)) active.push(task)
    else if (timestamp(task) >= cutoff) history.push(task)
  }
  for (const task of snapshot.data) if (!changed.has(task.uid)) add(task)
  for (const task of tasks) add(task)
  if (history.length > HISTORY_LIMIT) {
    history.sort(
      (a, b) =>
        Number(!b.end_time) - Number(!a.end_time) ||
        timestamp(b) - timestamp(a) ||
        b.uid.localeCompare(a.uid),
    )
  }
  return {
    data: active.concat(history.slice(0, HISTORY_LIMIT)),
    has_more: snapshot.has_more || history.length > HISTORY_LIMIT,
  }
}

const reconciling = new WeakSet<Promise<unknown>>()

/** Replace rows by ID, keeping each cached time range and status page independent. */
export function applyMonitorPatch(
  client: QueryClient,
  patch: MonitorPatch,
  isActive: () => boolean = () => true,
) {
  const changed = new Set(patch.changed)
  const tasks = new Map(patch.tasks.map((task) => [task.uid, task]))
  const runs = new Map(patch.runs.map((run) => [run.uid, run]))
  const queries = client
    .getQueryCache()
    .findAll({ queryKey: monitorQueryKeys.all })
  for (const query of queries) {
    const key = query.queryKey
    const kind = key[1]
    const current = query.state.data
    const reload = () =>
      void client.invalidateQueries({ queryKey: key, exact: true })
    if (kind === 'timeline' && !changed.size) continue
    if (kind === 'stats' && !patch.statistics) continue
    if (kind === 'runs' && !runs.size) continue
    if (kind === 'tasks' && (!runs.has(String(key[2])) || key[4])) continue
    const request = query.promise
    if (query.state.fetchStatus !== 'idle' && request) {
      // Don't cancel a slow snapshot on every event. Issue a single trailing read.
      if (!reconciling.has(request)) {
        reconciling.add(request)
        const reconcile = () => {
          if (
            isActive() &&
            query.promise === request &&
            client.getQueryCache().get(query.queryHash) === query
          )
            reload()
        }
        void request.then(reconcile, reconcile)
      }
      continue
    }
    if (
      !current ||
      query.state.isInvalidated ||
      query.state.status === 'error'
    ) {
      reload()
      continue
    }
    if (kind === 'timeline') {
      client.setQueryData(
        key,
        mergeTimeline(
          current as TimelineSnapshot,
          Number(key[2]),
          changed,
          patch.tasks,
        ),
      )
    } else if (kind === 'stats') {
      client.setQueryData(key, patch.statistics)
    } else if (kind === 'runs') {
      const page = current as PaginatedWorkflowRunsV2
      if (key[4] && patch.statistics) {
        // A status transition can move a row between pages.
        reload()
        continue
      }
      if (page.data.some((row) => runs.has(row.uid))) {
        client.setQueryData(key, {
          ...page,
          data: page.data.map((row) => runs.get(row.uid) ?? row),
        })
      }
    } else if (kind === 'tasks') {
      const rows = current as NodeRunRecordV2[]
      if (rows.some((row) => changed.has(row.uid) && !tasks.has(row.uid))) {
        // Blocked and untracked nodes are absent from timeline payloads.
        reload()
        continue
      }
      client.setQueryData(
        key,
        rows.map((row) => {
          const task = tasks.get(row.uid)
          return task ? { ...row, ...task } : row
        }),
      )
    }
  }
}
