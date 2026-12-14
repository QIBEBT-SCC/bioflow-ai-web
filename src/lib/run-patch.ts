import type { WorkflowDefinition, WorkflowNode } from '@/types/workflow'
import {
  type NodeRunDataV2,
  NodeRunStatusV2,
  type WorkflowRunPatchV2,
  type WorkflowRunV2,
} from '@/types/workflow-v2'

function quoteSegment(part: string): string {
  return encodeURIComponent(part).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
  )
}

export function definitionId(path: string[]): string {
  return path.length === 1
    ? path[0]
    : `@subgraph/${path.map(quoteSegment).join('/')}`
}

export function aggregateSubgraphStatus(
  statuses: NodeRunStatusV2[],
): NodeRunStatusV2 {
  if (statuses.includes(NodeRunStatusV2.FAILED)) return NodeRunStatusV2.FAILED
  if (statuses.includes(NodeRunStatusV2.BLOCKED)) return NodeRunStatusV2.BLOCKED
  if (
    statuses.length === 0 ||
    statuses.every((status) => status === NodeRunStatusV2.SUCCEEDED)
  ) {
    return NodeRunStatusV2.SUCCEEDED
  }
  if (statuses.includes(NodeRunStatusV2.RUNNING)) {
    return NodeRunStatusV2.RUNNING
  }
  if (
    statuses.includes(NodeRunStatusV2.CANCELLED) &&
    statuses.every(
      (status) =>
        status === NodeRunStatusV2.SUCCEEDED ||
        status === NodeRunStatusV2.CANCELLED,
    )
  ) {
    return NodeRunStatusV2.CANCELLED
  }
  if (statuses.includes(NodeRunStatusV2.SUCCEEDED)) {
    return NodeRunStatusV2.RUNNING
  }
  for (const candidate of [
    NodeRunStatusV2.QUEUED,
    NodeRunStatusV2.READY,
    NodeRunStatusV2.PENDING,
  ]) {
    if (statuses.includes(candidate)) return candidate
  }
  return NodeRunStatusV2.PENDING
}

function patchNodes(
  nodes: WorkflowNode[],
  path: string[],
  patch: WorkflowRunPatchV2,
): { nodes: WorkflowNode[]; statuses: NodeRunStatusV2[]; changed: boolean } {
  const statuses: NodeRunStatusV2[] = []
  let changed = false

  const nextNodes = nodes.map((node) => {
    const nodePath = [...path, node.id]
    const id = definitionId(nodePath)
    const nodeData = (node.data ?? {}) as Record<string, unknown>
    const currentRunData = nodeData.run_data as NodeRunDataV2 | undefined
    const nextPreview = Object.hasOwn(patch.preview_data, id)
      ? patch.preview_data[id]
      : undefined
    const nestedWorkflow = nodeData.workflow as WorkflowDefinition | undefined

    const isContainerSubgraph =
      node.type === 'subgraph' &&
      !Object.hasOwn(patch.node_runs, id) &&
      !currentRunData?.uid &&
      Array.isArray(nestedWorkflow?.nodes)

    if (isContainerSubgraph && nestedWorkflow) {
      const nestedResult = patchNodes(nestedWorkflow.nodes, nodePath, patch)
      statuses.push(...nestedResult.statuses)
      const nextStatus = aggregateSubgraphStatus(nestedResult.statuses)
      const statusChanged = currentRunData?.status !== nextStatus

      if (
        !nestedResult.changed &&
        !statusChanged &&
        nextPreview === undefined
      ) {
        return node
      }

      changed = true
      const nextData: Record<string, unknown> = {
        ...nodeData,
        ...(nestedResult.changed
          ? { workflow: { ...nestedWorkflow, nodes: nestedResult.nodes } }
          : {}),
        ...(statusChanged ? { run_data: { status: nextStatus } } : {}),
        ...(nextPreview !== undefined ? { preview_data: nextPreview } : {}),
      }
      return { ...node, data: nextData }
    }

    const nextRunData = Object.hasOwn(patch.node_runs, id)
      ? patch.node_runs[id]
      : undefined
    const effectiveStatus = (nextRunData ?? currentRunData)?.status
    if (effectiveStatus) {
      statuses.push(effectiveStatus)
    }

    if (nextRunData === undefined && nextPreview === undefined) {
      return node
    }

    changed = true
    const nextData: Record<string, unknown> = {
      ...nodeData,
      ...(nextRunData !== undefined ? { run_data: nextRunData } : {}),
      ...(nextPreview !== undefined ? { preview_data: nextPreview } : {}),
    }
    return { ...node, data: nextData }
  })

  return {
    nodes: changed ? nextNodes : nodes,
    statuses,
    changed,
  }
}

export function applyRunPatch(
  current: WorkflowRunV2,
  patch: WorkflowRunPatchV2,
): WorkflowRunV2 {
  if (patch.generation !== current.generation) {
    return current
  }

  const patchedNodes = patchNodes(current.nodes, [], patch)

  return {
    ...current,
    status: patch.status,
    settled: patch.settled,
    cancel_requested: patch.cancel_requested ?? current.cancel_requested,
    start_time: patch.start_time,
    end_time: patch.end_time,
    node_statistics: patch.node_statistics,
    reused_duration_seconds:
      patch.reused_duration_seconds ?? current.reused_duration_seconds,
    nodes: patchedNodes.nodes,
  }
}
