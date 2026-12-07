'use client'

import {
  type Edge,
  type NodeChange,
  useNodesState,
  useReactFlow,
} from '@xyflow/react'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import type {
  DownstreamFlowNode,
  DownstreamFlowNodeData,
  UpstreamColumnOption,
} from '@/components/downstream-editor/downstream-node'
import { computeDagreLayout } from '@/components/downstream-editor/layout'
import type {
  AvailableInputsResponse,
  DownstreamNode,
  DownstreamNodePatch,
  DownstreamNodePosition,
  DownstreamNodeRunStatus,
  DownstreamWorkflowDetail,
} from '@/types/downstream'

export interface DownstreamNodeCallbacks {
  onPatchNode: (nodeId: string, patch: DownstreamNodePatch) => Promise<void>
  onRunNode: (nodeId: string, mode: 'single_node' | 'from_node') => void
  onDeleteNode: (nodeId: string) => void
  onOpenTable: (node: DownstreamNode) => void
  onOpenImage: (node: DownstreamNode) => void
  onOpenInspector: (nodeId: string) => void
  onOpenOutputs: () => void
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (
    a === null ||
    b === null ||
    typeof a !== 'object' ||
    typeof b !== 'object'
  ) {
    return false
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
      return false
    }
    for (let i = 0; i < a.length; i += 1) {
      if (!deepEqual(a[i], b[i])) return false
    }
    return true
  }
  const objA = a as Record<string, unknown>
  const objB = b as Record<string, unknown>
  const keysA = Object.keys(objA)
  if (keysA.length !== Object.keys(objB).length) return false
  for (const key of keysA) {
    if (!Object.hasOwn(objB, key) || !deepEqual(objA[key], objB[key])) {
      return false
    }
  }
  return true
}

function buildArtifactCacheKey(
  workflow: DownstreamWorkflowDetail,
  node: DownstreamNode,
): string {
  return `${workflow.revision}:${node.fingerprint ?? ''}:${node.keyword ?? ''}:${node.output ?? ''}:${workflow.latest_run?.uid ?? ''}:${workflow.latest_run?.end_time ?? ''}`
}

function collectUpstreamColumnsByNodeId(
  workflow: DownstreamWorkflowDetail,
): Map<string, UpstreamColumnOption[]> {
  const nodesById = new Map(workflow.nodes.map((item) => [item.id, item]))
  const result = new Map<string, UpstreamColumnOption[]>()
  for (const node of workflow.nodes) {
    const seen = new Set<string>()
    const columns: UpstreamColumnOption[] = []
    for (const edge of workflow.edges) {
      if (edge.target_node !== node.id) continue
      const srcNode = nodesById.get(edge.source_node)
      const extraOutputs =
        srcNode?.artifact_summary &&
        typeof srcNode.artifact_summary.extra_outputs === 'object' &&
        srcNode.artifact_summary.extra_outputs !== null
          ? (srcNode.artifact_summary.extra_outputs as { columns?: unknown })
          : null
      if (!Array.isArray(extraOutputs?.columns)) continue
      for (const col of extraOutputs.columns) {
        if (!col || typeof col !== 'object') continue
        const candidate = col as { name?: unknown; dtype?: unknown }
        if (typeof candidate.name !== 'string' || seen.has(candidate.name))
          continue
        seen.add(candidate.name)
        columns.push({
          name: candidate.name,
          dtype: typeof candidate.dtype === 'string' ? candidate.dtype : 'str',
        })
      }
    }
    result.set(node.id, columns)
  }
  return result
}

function nodeDataEqual(
  prev: DownstreamFlowNodeData,
  next: DownstreamFlowNodeData,
): boolean {
  return (
    prev.projectId === next.projectId &&
    prev.wfUid === next.wfUid &&
    prev.cacheKey === next.cacheKey &&
    prev.liveStatus === next.liveStatus &&
    prev.availableInputs === next.availableInputs &&
    deepEqual(prev.node, next.node) &&
    deepEqual(prev.upstreamColumns, next.upstreamColumns)
  )
}

export function useDownstreamFlow({
  projectId,
  wfUid,
  workflow,
  liveNodeStatuses,
  availableInputs,
  callbacks,
}: {
  projectId: string
  wfUid: string
  workflow: DownstreamWorkflowDetail | undefined
  liveNodeStatuses: Record<string, DownstreamNodeRunStatus>
  availableInputs?: AvailableInputsResponse
  callbacks: DownstreamNodeCallbacks
}) {
  const callbacksRef = useRef(callbacks)
  callbacksRef.current = callbacks

  const stableCallbacks = useMemo<DownstreamNodeCallbacks>(
    () => ({
      onPatchNode: (nodeId, patch) =>
        callbacksRef.current.onPatchNode(nodeId, patch),
      onRunNode: (nodeId, mode) => callbacksRef.current.onRunNode(nodeId, mode),
      onDeleteNode: (nodeId) => callbacksRef.current.onDeleteNode(nodeId),
      onOpenTable: (node) => callbacksRef.current.onOpenTable(node),
      onOpenImage: (node) => callbacksRef.current.onOpenImage(node),
      onOpenInspector: (nodeId) => callbacksRef.current.onOpenInspector(nodeId),
      onOpenOutputs: () => callbacksRef.current.onOpenOutputs(),
    }),
    [],
  )

  const [flowNodes, setFlowNodes, onNodesChange] =
    useNodesState<DownstreamFlowNode>([])
  const { getNodes } = useReactFlow<DownstreamFlowNode, Edge>()
  const prevWfUidRef = useRef<string | null>(null)

  const upstreamColumnsByNodeId = useMemo(
    () => (workflow ? collectUpstreamColumnsByNodeId(workflow) : new Map()),
    [workflow],
  )

  useEffect(() => {
    if (!workflow) {
      prevWfUidRef.current = null
      setFlowNodes([])
      return
    }

    const isSameWorkflow = prevWfUidRef.current === workflow.uid
    prevWfUidRef.current = workflow.uid
    const computedLayout = computeDagreLayout(
      workflow.nodes,
      workflow.edges,
      workflow.ui_layout,
    )

    setFlowNodes((currentNodes) => {
      const currentMap = isSameWorkflow
        ? new Map(currentNodes.map((n) => [n.id, n]))
        : new Map<string, DownstreamFlowNode>()
      let changed =
        !isSameWorkflow || currentNodes.length !== workflow.nodes.length

      const nextNodes = workflow.nodes.map((node, index) => {
        const nextData: DownstreamFlowNodeData = {
          projectId,
          wfUid,
          cacheKey: buildArtifactCacheKey(workflow, node),
          node,
          liveStatus: liveNodeStatuses[node.id],
          availableInputs,
          upstreamColumns: upstreamColumnsByNodeId.get(node.id) ?? [],
          ...stableCallbacks,
        }

        const currentNode = currentMap.get(node.id)
        if (!currentNode) {
          changed = true
          return {
            id: node.id,
            type: 'downstreamNode' as const,
            dragHandle: '.nodeDragable',
            position: computedLayout[node.id] ?? { x: 0, y: 0 },
            data: nextData,
          }
        }

        if (currentNodes[index] !== currentNode) {
          changed = true
        }

        if (nodeDataEqual(currentNode.data, nextData)) {
          return currentNode
        }

        changed = true
        return {
          ...currentNode,
          dragHandle: '.nodeDragable',
          position: currentNode.position,
          measured: currentNode.measured,
          selected: currentNode.selected,
          dragging: currentNode.dragging,
          data: nextData,
        }
      })

      return changed ? nextNodes : currentNodes
    })
  }, [
    workflow,
    projectId,
    wfUid,
    liveNodeStatuses,
    availableInputs,
    upstreamColumnsByNodeId,
    stableCallbacks,
    setFlowNodes,
  ])

  const handleNodesChange = useCallback(
    (changes: NodeChange<DownstreamFlowNode>[]) => {
      const filtered = changes.filter((change) => change.type !== 'remove')
      if (filtered.length > 0) onNodesChange(filtered)
    },
    [onNodesChange],
  )

  const prevEdgesRef = useRef<Edge[]>([])
  const flowEdges = useMemo<Edge[]>(() => {
    if (!workflow) {
      prevEdgesRef.current = []
      return []
    }
    const prevById = new Map(prevEdgesRef.current.map((e) => [e.id, e]))
    let changed = prevEdgesRef.current.length !== workflow.edges.length

    const nextEdges = workflow.edges.map((edge, index) => {
      const id = `${edge.source_node}.${edge.source_handle}->${edge.target_node}.${edge.target_handle}`
      const prev = prevById.get(id)
      if (
        prev &&
        prev.source === edge.source_node &&
        prev.sourceHandle === edge.source_handle &&
        prev.target === edge.target_node &&
        prev.targetHandle === edge.target_handle &&
        prev.animated === true
      ) {
        if (prevEdgesRef.current[index] !== prev) changed = true
        return prev
      }
      changed = true
      return {
        id,
        source: edge.source_node,
        sourceHandle: edge.source_handle,
        target: edge.target_node,
        targetHandle: edge.target_handle,
        animated: true,
      }
    })

    if (!changed) return prevEdgesRef.current
    prevEdgesRef.current = nextEdges
    return nextEdges
  }, [workflow])

  const getCurrentLayout = useCallback((): Record<
    string,
    DownstreamNodePosition
  > => {
    const layout: Record<string, DownstreamNodePosition> = {
      ...(workflow?.ui_layout ?? {}),
    }
    for (const node of getNodes()) {
      layout[node.id] = {
        x: Math.round(node.position.x),
        y: Math.round(node.position.y),
      }
    }
    return layout
  }, [getNodes, workflow?.ui_layout])

  const applyLayout = useCallback(
    (positions: Record<string, DownstreamNodePosition>) => {
      setFlowNodes((currentNodes) =>
        currentNodes.map((n) => ({
          ...n,
          position: positions[n.id] ?? n.position,
        })),
      )
    },
    [setFlowNodes],
  )

  const selectNode = useCallback(
    (nodeId: string | null) => {
      setFlowNodes((currentNodes) => {
        let changed = false
        const next = currentNodes.map((n) => {
          const shouldSelect = nodeId !== null && n.id === nodeId
          if (Boolean(n.selected) === shouldSelect) return n
          changed = true
          return { ...n, selected: shouldSelect }
        })
        return changed ? next : currentNodes
      })
    },
    [setFlowNodes],
  )

  return {
    flowNodes,
    flowEdges,
    handleNodesChange,
    getCurrentLayout,
    applyLayout,
    selectNode,
  }
}
