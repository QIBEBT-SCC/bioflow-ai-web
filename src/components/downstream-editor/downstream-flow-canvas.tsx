'use client'

import {
  Background,
  BackgroundVariant,
  type Connection,
  Controls,
  type Edge,
  MiniMap,
  type NodeTypes,
  type OnDelete,
  ReactFlow,
  useReactFlow,
  type XYPosition,
} from '@xyflow/react'
import type React from 'react'
import { memo, useCallback, useImperativeHandle, useState } from 'react'
import {
  type DownstreamFlowNode,
  DownstreamFlowNodeCard,
} from '@/components/downstream-editor/downstream-node'
import { DownstreamPanelMenu } from '@/components/downstream-editor/downstream-panel-menu'
import { ReadOnlyProvider } from '@/components/node-editor/read-only-context'
import {
  type DownstreamNodeCallbacks,
  useDownstreamFlow,
} from '@/hooks/use-downstream-flow'
import type {
  AvailableInputsResponse,
  DownstreamNodePosition,
  DownstreamNodeRunStatus,
  DownstreamNodeType,
  DownstreamWorkflowDetail,
} from '@/types/downstream'

const NODE_TYPES: NodeTypes = {
  downstreamNode: DownstreamFlowNodeCard,
}
const DEFAULT_EDGE_OPTIONS = { animated: true }
const FIT_VIEW_OPTIONS = { padding: 0.2 }
const PRO_OPTIONS = { hideAttribution: true }
const DELETE_KEY_CODES = ['Backspace', 'Delete']

export interface DownstreamFlowCanvasHandle {
  getLayout: () => Record<string, DownstreamNodePosition>
  applyLayout: (positions: Record<string, DownstreamNodePosition>) => void
  selectNode: (nodeId: string | null) => void
}

interface DownstreamFlowCanvasProps {
  ref?: React.Ref<DownstreamFlowCanvasHandle>
  projectId: string
  wfUid: string
  workflow: DownstreamWorkflowDetail
  liveNodeStatuses: Record<string, DownstreamNodeRunStatus>
  availableInputs?: AvailableInputsResponse
  isLocked: boolean
  isActive: boolean
  onSelectNode: (nodeId: string | null) => void
  onAddNodeAtPosition: (
    nodeType: DownstreamNodeType,
    position: XYPosition,
  ) => void
  onPersistLayout: (layout: Record<string, DownstreamNodePosition>) => void
  onConnect: (connection: Connection) => void
  onDelete: OnDelete<DownstreamFlowNode, Edge>
  nodeCallbacks: DownstreamNodeCallbacks
}

export const DownstreamFlowCanvas = memo(function DownstreamFlowCanvas({
  ref,
  projectId,
  wfUid,
  workflow,
  liveNodeStatuses,
  availableInputs,
  isLocked,
  isActive,
  onSelectNode,
  onAddNodeAtPosition,
  onPersistLayout,
  onConnect,
  onDelete,
  nodeCallbacks,
}: DownstreamFlowCanvasProps) {
  const { fitView, screenToFlowPosition } = useReactFlow()
  const {
    flowNodes,
    flowEdges,
    handleNodesChange,
    getCurrentLayout,
    applyLayout,
    selectNode,
  } = useDownstreamFlow({
    projectId,
    wfUid,
    workflow,
    liveNodeStatuses,
    availableInputs,
    callbacks: nodeCallbacks,
  })

  const [menuPosition, setMenuPosition] = useState<XYPosition>({ x: 0, y: 0 })
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  useImperativeHandle(
    ref,
    () => ({
      getLayout: getCurrentLayout,
      applyLayout: (positions) => {
        applyLayout(positions)
        requestAnimationFrame(() => {
          void fitView({ padding: 0.15, duration: 500 })
        })
      },
      selectNode,
    }),
    [getCurrentLayout, applyLayout, fitView, selectNode],
  )

  const handleNodeDragStop = useCallback(
    (_event: React.MouseEvent, draggedNode: DownstreamFlowNode) => {
      if (isLocked) return
      const nextLayout = {
        ...getCurrentLayout(),
        [draggedNode.id]: {
          x: Math.round(draggedNode.position.x),
          y: Math.round(draggedNode.position.y),
        },
      }
      onPersistLayout(nextLayout)
    },
    [isLocked, getCurrentLayout, onPersistLayout],
  )

  const handlePaneContextMenu = useCallback(
    (event: MouseEvent | React.MouseEvent<Element, MouseEvent>) => {
      if (isLocked) return
      event.preventDefault()
      setMenuPosition({ x: event.clientX, y: event.clientY })
      setIsMenuOpen(true)
    },
    [isLocked],
  )

  const handleNodeClick = useCallback(
    (_event: React.MouseEvent, clickedNode: DownstreamFlowNode) => {
      onSelectNode(clickedNode.id)
    },
    [onSelectNode],
  )

  const handlePaneClick = useCallback(() => {
    setIsMenuOpen(false)
    onSelectNode(null)
  }, [onSelectNode])

  const handleCloseMenu = useCallback(() => {
    setIsMenuOpen(false)
  }, [])

  const handleSelectContextMenuNode = useCallback(
    (nodeType: DownstreamNodeType) => {
      onAddNodeAtPosition(
        nodeType,
        screenToFlowPosition(menuPosition, { snapToGrid: true }),
      )
    },
    [menuPosition, onAddNodeAtPosition, screenToFlowPosition],
  )

  return (
    <div className='relative min-w-0 flex-1'>
      <ReadOnlyProvider value={isLocked}>
        <ReactFlow
          nodes={flowNodes}
          edges={flowEdges}
          nodeTypes={NODE_TYPES}
          nodesDraggable={!isLocked}
          nodesConnectable={!isLocked}
          elementsSelectable
          deleteKeyCode={isLocked || !isActive ? null : DELETE_KEY_CODES}
          defaultEdgeOptions={DEFAULT_EDGE_OPTIONS}
          onNodesChange={handleNodesChange}
          onNodeDragStop={handleNodeDragStop}
          onConnect={onConnect}
          onDelete={onDelete}
          onNodeClick={handleNodeClick}
          onPaneContextMenu={handlePaneContextMenu}
          onNodeContextMenu={handlePaneContextMenu}
          onPaneClick={handlePaneClick}
          minZoom={0.05}
          fitView
          fitViewOptions={FIT_VIEW_OPTIONS}
          className='bg-gray-50'
          proOptions={PRO_OPTIONS}
        >
          <Background
            variant={BackgroundVariant.Dots}
            className='bg-gray-100!'
          />
          <Controls />
          <MiniMap nodeStrokeWidth={3} zoomable pannable />
        </ReactFlow>
      </ReadOnlyProvider>

      <DownstreamPanelMenu
        isOpen={isMenuOpen && !isLocked}
        position={menuPosition}
        onClose={handleCloseMenu}
        onSelectNode={handleSelectContextMenuNode}
      />
    </div>
  )
})
