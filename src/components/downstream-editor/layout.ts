import { Graph, layout } from '@dagrejs/dagre'
import type { WorkflowLayoutMode } from '@/lib/workflow-layout'
import type {
  DownstreamEdge,
  DownstreamNode,
  DownstreamNodePayload,
  DownstreamNodePosition,
} from '@/types/downstream'

const NODE_WIDTH = 300
const NODE_HEIGHT = 240

const LAYOUT_SPACING: Record<
  WorkflowLayoutMode,
  { nodesep: number; ranksep: number }
> = {
  standard: { nodesep: 64, ranksep: 120 },
  compact: { nodesep: 32, ranksep: 64 },
}

export function computeDagreLayout(
  nodes: DownstreamNode[],
  edges: DownstreamEdge[],
  existingLayout: Record<string, DownstreamNodePosition> = {},
  {
    forceAll = false,
    mode = 'standard',
  }: { forceAll?: boolean; mode?: WorkflowLayoutMode } = {},
): Record<string, DownstreamNodePosition> {
  const spacing = LAYOUT_SPACING[mode]
  const graph = new Graph().setDefaultEdgeLabel(() => ({}))
  graph.setGraph({
    rankdir: 'LR',
    nodesep: spacing.nodesep,
    ranksep: spacing.ranksep,
    marginx: 32,
    marginy: 32,
  })

  for (const node of nodes) {
    graph.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT })
  }
  for (const edge of edges) {
    if (graph.hasNode(edge.source_node) && graph.hasNode(edge.target_node)) {
      graph.setEdge(edge.source_node, edge.target_node)
    }
  }

  layout(graph)

  const positions: Record<string, DownstreamNodePosition> = {}
  for (const node of nodes) {
    const saved = existingLayout[node.id]
    if (
      !forceAll &&
      saved &&
      Number.isFinite(saved.x) &&
      Number.isFinite(saved.y)
    ) {
      positions[node.id] = saved
      continue
    }
    const laidOut = graph.node(node.id)
    if (laidOut) {
      positions[node.id] = {
        x: Math.round(laidOut.x - NODE_WIDTH / 2),
        y: Math.round(laidOut.y - NODE_HEIGHT / 2),
      }
    } else {
      positions[node.id] = { x: 0, y: 0 }
    }
  }
  return positions
}

export function toNodePayload(node: DownstreamNode): DownstreamNodePayload {
  return {
    id: node.id,
    type: node.type,
    mark_name: node.mark_name,
    keyword: node.keyword,
    output: node.output,
    label: node.label,
    params: { ...node.params },
    code: node.code,
  }
}
