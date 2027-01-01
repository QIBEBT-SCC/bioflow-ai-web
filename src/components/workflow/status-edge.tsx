'use client'

import {
  BaseEdge,
  type EdgeProps,
  getBezierPath,
  type InternalNode,
  type Node,
  Position,
  useInternalNode,
} from '@xyflow/react'
import { memo } from 'react'
import { RUN_STATUS_APPEARANCE, statusToneClasses } from '@/lib/status'
import { NodeRunStatusV2 } from '@/types/workflow-v2'

const getHandleCoords = (
  node: InternalNode<Node>,
  pos: Position,
  handleId?: string | null,
) => {
  const type = pos === Position.Left ? 'target' : 'source'
  const handles = node.internals.handleBounds?.[type] ?? []
  const handle =
    (handleId ? handles.find((h) => h.id === handleId) : undefined) ??
    handles.find((h) => h.position === pos)
  if (!handle) return [0, 0] as const
  let ox = handle.width / 2
  let oy = handle.height / 2
  if (pos === Position.Left) ox = 0
  else if (pos === Position.Right) ox = handle.width
  else if (pos === Position.Top) oy = 0
  else if (pos === Position.Bottom) oy = handle.height
  return [
    node.internals.positionAbsolute.x + handle.x + ox,
    node.internals.positionAbsolute.y + handle.y + oy,
  ] as const
}

export const StatusEdge = memo(function StatusEdge({
  id,
  source,
  target,
  sourceHandleId,
  targetHandleId,
  markerEnd,
  data,
}: EdgeProps) {
  const sourceNode = useInternalNode(source)
  const targetNode = useInternalNode(target)

  if (!(sourceNode && targetNode)) return null

  const [sx, sy] = getHandleCoords(sourceNode, Position.Right, sourceHandleId)
  const [tx, ty] = getHandleCoords(targetNode, Position.Left, targetHandleId)

  const [edgePath] = getBezierPath({
    sourceX: sx,
    sourceY: sy,
    sourcePosition: Position.Right,
    targetX: tx,
    targetY: ty,
    targetPosition: Position.Left,
  })

  const status = data?.status as NodeRunStatusV2 | undefined
  const running = status === NodeRunStatusV2.RUNNING
  const solid =
    running ||
    status === NodeRunStatusV2.SUCCEEDED ||
    status === NodeRunStatusV2.FAILED
  const tone =
    status && status !== NodeRunStatusV2.PENDING
      ? RUN_STATUS_APPEARANCE[status].tone
      : 'neutral'
  return (
    <g className={statusToneClasses[tone].text}>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          stroke: 'currentColor',
          strokeWidth: solid ? 2 : 1.5,
          strokeDasharray: solid ? undefined : '4,4',
        }}
      />
      {running && (
        <circle fill='currentColor' r='4'>
          <animateMotion dur='2s' path={edgePath} repeatCount='indefinite' />
        </circle>
      )}
    </g>
  )
})
