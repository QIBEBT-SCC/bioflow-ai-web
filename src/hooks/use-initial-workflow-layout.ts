'use client'

import {
  type Edge,
  type Node,
  useNodesInitialized,
  useReactFlow,
} from '@xyflow/react'
import { useEffect, useRef } from 'react'
import { layoutSubgraph } from '@/lib/subgraph-interface'
import { useNodeEditorStore } from '@/stores/nodeviewStore'

interface UseInitialWorkflowLayoutOptions {
  onLayout: () => void
  edges: Edge[]
  layoutKey: string | null
  nodesReady: boolean
  setNodes: (nodes: Node[]) => void
}

export function useInitialWorkflowLayout({
  onLayout,
  edges,
  layoutKey,
  nodesReady,
  setNodes,
}: UseInitialWorkflowLayoutOptions): void {
  const { fitView, getNodes } = useReactFlow()
  const nodesInitialized = useNodesInitialized()
  const completedLayoutKey = useRef<string | null>(null)

  useEffect(() => {
    if (!layoutKey) {
      completedLayoutKey.current = null
      return
    }

    if (
      completedLayoutKey.current === layoutKey ||
      !nodesReady ||
      !nodesInitialized
    ) {
      return
    }

    let fitViewFrame: number | undefined
    const layoutFrame = requestAnimationFrame(() => {
      const store = useNodeEditorStore.getState()
      const layouted = layoutSubgraph(
        { ...store.getGraph(), nodes: getNodes(), edges },
        { initialLayout: true },
      )
      setNodes(layouted.nodes)
      if (layouted.interface) store.setInterface(layouted.interface)
      onLayout()

      fitViewFrame = requestAnimationFrame(() => {
        completedLayoutKey.current = layoutKey
        void fitView({ padding: 0.15, duration: 500 })
      })
    })

    return () => {
      cancelAnimationFrame(layoutFrame)
      if (fitViewFrame !== undefined) {
        cancelAnimationFrame(fitViewFrame)
      }
    }
  }, [
    edges,
    onLayout,
    fitView,
    getNodes,
    layoutKey,
    nodesInitialized,
    nodesReady,
    setNodes,
  ])
}
