'use client'

import { useQueries } from '@tanstack/react-query'
import {
  Background,
  BackgroundVariant,
  Controls,
  type Edge,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type XYPosition,
} from '@xyflow/react'
import {
  ArrowLeftIcon,
  LogOutIcon,
  PanelRightIcon,
  SaveIcon,
} from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import type React from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useShallow } from 'zustand/react/shallow'
import { getToolArg } from '@/app/actions/tool'
import { ChatSidebar } from '@/components/chat/chat-sidebar'
import { ChatSidebarToggle } from '@/components/chat/chat-sidebar-toggle'
import type { PageCrumb } from '@/components/layout/page-shell'
import { ArrangeMenu } from '@/components/node-editor/arrange-menu'
import { EditorTopbar } from '@/components/node-editor/editor-topbar'
import { TemplateLibrary } from '@/components/node-editor/load-workflow-dialog'
import { PanelMenu } from '@/components/node-editor/menu/panel-menu'
import {
  nodeDefaultData,
  nodeTypes,
} from '@/components/node-editor/node-registry'
import { SaveAsDialog } from '@/components/node-editor/save-as-dialog'
import { SubgraphNavigation } from '@/components/node-editor/subgraph-context'
import { SubgraphInterfaceEditor } from '@/components/node-editor/subgraph-interface-editor'
import { WorkflowFileMenu } from '@/components/node-editor/workflow-file-menu'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { SidebarInset } from '@/components/ui/sidebar'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { useChatSidebarResize } from '@/hooks/use-chat-sidebar-resize'
import { useInitialWorkflowLayout } from '@/hooks/use-initial-workflow-layout'
import { useProject } from '@/hooks/use-project'
import { useSubgraphInterface } from '@/hooks/use-subgraph-interface'
import { useUpdateWorkflow, useWorkflow } from '@/hooks/use-workflow'
import { generateLetterId } from '@/lib/id-generator'
import { toolQueryKeys } from '@/lib/query-keys'
import { emptyInterface } from '@/lib/subgraph'
import { layoutSubgraph } from '@/lib/subgraph-interface'
import {
  prepareWorkflowNodes,
  type WorkflowLayoutMode,
} from '@/lib/workflow-layout'
import { useChatSidebarStore } from '@/stores/chat-sidebar-store'
import { useNodeEditorStore } from '@/stores/nodeviewStore'
import type { CodeInfo } from '@/types/code'
import {
  type Workflow,
  type WorkflowDefinition,
  WorkflowType,
} from '@/types/workflow'

function buildEditorBaseCrumbs({
  isProjectMode,
  isSubgraphMode,
  projectId,
  projectName,
  projectsLabel,
  subgraphManagementLabel,
  editorTitle,
  workflowName,
}: {
  isProjectMode: boolean
  isSubgraphMode: boolean
  projectId: string | null
  projectName?: string
  projectsLabel: string
  subgraphManagementLabel: string
  editorTitle: string
  workflowName?: string
}): PageCrumb[] {
  const tail = workflowName ? [{ label: workflowName }] : []
  if (isProjectMode && projectId) {
    return [
      { label: projectsLabel, href: '/project' },
      { label: projectName ?? projectId, href: `/project/${projectId}` },
      ...tail,
    ]
  }
  if (isSubgraphMode) {
    return [{ label: subgraphManagementLabel, href: '/subgraph' }, ...tail]
  }
  return [{ label: editorTitle }, ...tail]
}

function SaveToolbarButton({
  variant,
  disabled,
  isSaving,
  inSubgraph,
  onSave,
}: {
  variant: 'default' | 'outline'
  disabled: boolean
  isSaving: boolean
  inSubgraph: boolean
  onSave: () => void
}) {
  const t = useTranslations('editor')
  const button = (
    <Button variant={variant} size='sm' onClick={onSave} disabled={disabled}>
      <SaveIcon className='size-4' />
      {isSaving ? t('saving') : t('save')}
    </Button>
  )
  if (!inSubgraph) return button
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent>{t('subgraph.save_workflow_hint')}</TooltipContent>
    </Tooltip>
  )
}

function EditorToolbar({
  workflowName,
  hasLoadedWorkflow,
  isSaving,
  isProjectMode,
  isSubgraphMode,
  isSubmodule,
  inSubgraph,
  hasNodes,
  hasEdges,
  edgesReady,
  hasInterface,
  interfacePanelOpen,
  onBackToParent,
  onSave,
  onLayout,
  onCleanEdges,
  onToggleInterface,
  onExit,
}: {
  workflowName?: string
  hasLoadedWorkflow: boolean
  isSaving: boolean
  isProjectMode: boolean
  isSubgraphMode: boolean
  isSubmodule: boolean
  inSubgraph: boolean
  hasNodes: boolean
  hasEdges: boolean
  edgesReady: boolean
  hasInterface: boolean
  interfacePanelOpen: boolean
  onBackToParent: () => void
  onSave: () => void
  onLayout: (mode: WorkflowLayoutMode) => void
  onCleanEdges: () => void
  onToggleInterface: () => void
  onExit: () => void
}) {
  const t = useTranslations('editor')
  const showExit = isProjectMode || isSubgraphMode
  const saveVariant = showExit || isSubmodule ? 'default' : 'outline'
  const interfaceToggleLabel = t(
    interfacePanelOpen ? 'subgraph.hide_interface' : 'subgraph.show_interface',
  )

  return (
    <TooltipProvider>
      <div className='flex h-11 items-center gap-1 border-b bg-muted/30 px-3'>
        {inSubgraph && (
          <>
            <Button variant='ghost' size='sm' onClick={onBackToParent}>
              <ArrowLeftIcon className='size-4' />
              {t('subgraph.back_to_parent')}
            </Button>
            <Separator orientation='vertical' className='mx-1 h-5!' />
          </>
        )}
        <WorkflowFileMenu workflowName={workflowName} />
        <SaveToolbarButton
          variant={saveVariant}
          disabled={!hasLoadedWorkflow || isSaving}
          isSaving={isSaving}
          inSubgraph={inSubgraph}
          onSave={onSave}
        />

        <Separator orientation='vertical' className='mx-1 h-5!' />

        <ArrangeMenu
          layoutDisabled={!hasNodes}
          cleanEdgesDisabled={!hasEdges || !edgesReady}
          onLayout={onLayout}
          onCleanEdges={onCleanEdges}
        />

        <div className='ml-auto flex items-center gap-2'>
          {!showExit && (
            <span className='hidden text-xs text-muted-foreground xl:inline'>
              {t('right_click_to_add')}
            </span>
          )}
          {hasInterface && (
            <Button
              variant={interfacePanelOpen ? 'secondary' : 'ghost'}
              size='sm'
              onClick={onToggleInterface}
              aria-label={interfaceToggleLabel}
            >
              <PanelRightIcon className='size-4' />
              <span className='hidden sm:inline'>
                {t('subgraph.interface')}
              </span>
            </Button>
          )}
          <Button variant='outline' size='sm' onClick={onExit}>
            <LogOutIcon className='size-4' />
            {t('exit')}
          </Button>
        </div>
      </div>
    </TooltipProvider>
  )
}

// React Flow changes selections and measured dimensions without changing the template.
function canvasSnapshot(graph: WorkflowDefinition) {
  return JSON.stringify({
    nodes: graph.nodes.map(({ id, type, data, position }) => [
      id,
      type,
      data,
      position,
    ]),
    edges: graph.edges.map(({ source, sourceHandle, target, targetHandle }) => [
      source,
      sourceHandle,
      target,
      targetHandle,
    ]),
    ports: graph.interface,
  })
}

function collectToolIds(nodes: WorkflowDefinition['nodes']) {
  const ids = new Set<string>()
  for (const node of nodes) {
    const uid = node.data?.tool_uid
    if (node.type === 'tool' && typeof uid === 'string' && uid) ids.add(uid)
  }
  return [...ids]
}

function usePreparedGraph(
  uid: string,
  data: Workflow | undefined,
  updatedAt: number,
) {
  return useMemo(() => {
    if (!uid || !data) return null
    const { nodes, edges } = data.workflow
    const prepared = prepareWorkflowNodes(nodes)
    const layoutKey = prepared.needsLayout
      ? [
          uid,
          updatedAt,
          ...nodes.map((n) => n.id),
          ...edges.map((e) => `${e.source}>${e.target}`),
        ].join('|')
      : null
    return { ...prepared, edges, layoutKey }
  }, [uid, data, updatedAt])
}

function useCanvasInsert(clickPosition: XYPosition) {
  const t = useTranslations('editor')
  const { screenToFlowPosition } = useReactFlow()
  const nodes = useNodeEditorStore((s) => s.nodes)
  const setNodes = useNodeEditorStore((s) => s.setNodes)
  // 添加节点（通用方法）
  const onAddNode = useCallback(
    (nodeType: string, resourceId?: string, resourceName?: string) => {
      const nodeId = generateLetterId()
      const position = screenToFlowPosition(clickPosition, { snapToGrid: true })
      const selectedNodes =
        nodeType === 'note'
          ? nodes.filter((node) => node.selected && node.type !== 'note')
          : []
      const anchorNodeId =
        selectedNodes.length === 1 ? selectedNodes[0].id : null

      // 节点默认 data（特殊节点覆盖 registry 默认值）
      const defaultData = {
        ...nodeDefaultData[nodeType],
        ...(nodeType === 'tool' && { tool_uid: resourceId }),
        ...(nodeType === 'resource_db' && {
          db_id: resourceId,
          db_name: resourceName ?? '',
        }),
        ...(nodeType === 'note' && { anchor_node_id: anchorNodeId }),
      }

      const config = { data: defaultData }
      const newNode = {
        id: nodeId,
        type: nodeType,
        dragHandle: '.nodeDragable',
        position,
        data: config?.data ?? {},
        zIndex: nodeType === 'note' ? -10 : 20,
      }

      setNodes((prev) => [...prev, newNode])
      toast.success(t('node_added'))
    },
    [clickPosition, nodes, screenToFlowPosition, setNodes, t],
  )

  const onAddExistingCode = useCallback(
    (code: CodeInfo) => {
      const nodeId = generateLetterId()
      const position = screenToFlowPosition(clickPosition, { snapToGrid: true })
      const data = {
        code: code.code,
        description: code.description,
        ...(code.node_type === 'code_python' && {
          dependencies: [...code.dependencies],
        }),
      }

      setNodes((prev) => [
        ...prev,
        {
          id: nodeId,
          type: code.node_type,
          dragHandle: '.nodeDragable',
          position,
          data,
          zIndex: 20,
        },
      ])
      toast.success(t('node_added'))
    },
    [clickPosition, screenToFlowPosition, setNodes, t],
  )

  return { onAddNode, onAddExistingCode }
}

function useCleanDirtyEdges() {
  const t = useTranslations('editor')
  const { getInternalNode } = useReactFlow()
  const nodes = useNodeEditorStore((state) => state.nodes)
  const edges = useNodeEditorStore((state) => state.edges)
  const setEdges = useNodeEditorStore((state) => state.setEdges)
  const onCleanDirtyEdges = useCallback(() => {
    const nodeIds = new Set(nodes.map((node) => node.id))
    const seenConnections = new Set<string>()
    const cleanEdges = edges.filter((edge) => {
      if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) {
        return false
      }

      const sourceHandles = getInternalNode(edge.source)?.internals.handleBounds
        ?.source
      const targetHandles = getInternalNode(edge.target)?.internals.handleBounds
        ?.target
      const hasSourceHandle = sourceHandles?.some(
        (handle) => handle.id === edge.sourceHandle,
      )
      const hasTargetHandle = targetHandles?.some(
        (handle) => handle.id === edge.targetHandle,
      )

      if (!hasSourceHandle || !hasTargetHandle) {
        return false
      }

      const connectionKey = JSON.stringify([
        edge.source,
        edge.sourceHandle,
        edge.target,
        edge.targetHandle,
      ])
      if (seenConnections.has(connectionKey)) {
        return false
      }

      seenConnections.add(connectionKey)
      return true
    })

    const removedCount = edges.length - cleanEdges.length
    if (removedCount === 0) {
      toast.info(t('no_dirty_edges'))
      return
    }

    setEdges(cleanEdges)
    toast.success(t('dirty_edges_removed', { count: removedCount }))
  }, [edges, getInternalNode, nodes, setEdges, t])

  return onCleanDirtyEdges
}

function useCanvasDocument(
  projectId: string | null,
  currentWorkflowUid: string,
  allToolsLoaded: boolean,
) {
  const t = useTranslations('editor')
  const edges = useNodeEditorStore((state) => state.edges)
  const setNodes = useNodeEditorStore((state) => state.setNodes)
  const isProjectMode = !!projectId
  const [creating, setCreating] = useState(false)
  const {
    data: workflowData,
    error: loadError,
    dataUpdatedAt: workflowDataUpdatedAt,
  } = useWorkflow(currentWorkflowUid, projectId ?? undefined)
  const updateWorkflowMutation = useUpdateWorkflow(projectId ?? undefined)
  const loadedRevision = useRef<number | undefined>(undefined)
  const savedCanvas = useRef<string | null>(null)
  const loadedWorkflowUidRef = useRef<string | null>(null)
  const skipNextReloadUidRef = useRef<string | null>(null)
  const preparedWorkflow = usePreparedGraph(
    currentWorkflowUid,
    workflowData,
    workflowDataUpdatedAt,
  )
  const recordCanvas = useCallback(() => {
    savedCanvas.current = canvasSnapshot(
      useNodeEditorStore.getState().getRootGraph(),
    )
  }, [])
  const hasUnsavedChanges = useCallback(
    () =>
      savedCanvas.current !==
      canvasSnapshot(useNodeEditorStore.getState().getRootGraph()),
    [],
  )

  useInitialWorkflowLayout({
    onLayout: recordCanvas,
    edges,
    layoutKey: preparedWorkflow?.layoutKey ?? null,
    nodesReady: allToolsLoaded,
    setNodes,
  })

  useEffect(() => {
    const store = useNodeEditorStore.getState()
    store.setCurrentWorkflowUid(currentWorkflowUid)
    store.loadGraph({ nodes: [], edges: [] })
    loadedWorkflowUidRef.current = null
    loadedRevision.current = undefined
  }, [currentWorkflowUid])

  // 加载workflow数据（同工作流刷新保留子图路径，并自动为子模块初始化接口）
  useEffect(() => {
    if (!preparedWorkflow || !workflowData) return
    if (
      skipNextReloadUidRef.current === currentWorkflowUid &&
      workflowData.revision === loadedRevision.current
    ) {
      skipNextReloadUidRef.current = null
      return
    }
    const preservePath = loadedWorkflowUidRef.current === currentWorkflowUid
    if (preservePath && isProjectMode && hasUnsavedChanges()) {
      toast.warning(t('external_change'))
      return
    }
    loadedRevision.current = workflowData.revision
    loadedWorkflowUidRef.current = currentWorkflowUid
    const effectiveInterface =
      workflowData.workflow.interface ??
      (workflowData.wf_type === WorkflowType.SUBMODULE
        ? emptyInterface()
        : null)
    useNodeEditorStore.getState().loadGraph(
      {
        nodes: preparedWorkflow.nodes,
        edges: preparedWorkflow.edges,
        interface: effectiveInterface,
      },
      { preservePath },
    )
    recordCanvas()
  }, [
    currentWorkflowUid,
    preparedWorkflow,
    workflowData,
    recordCanvas,
    hasUnsavedChanges,
    t,
    isProjectMode,
  ])

  // 保存workflow
  const onSave = useCallback(() => {
    if (!currentWorkflowUid) {
      setCreating(true)
      return
    }
    if (!workflowData?.workflow) {
      toast.error(t('no_workflow_loaded'))
      return
    }

    const savingUid = currentWorkflowUid
    const graph = useNodeEditorStore.getState().getRootGraph()
    updateWorkflowMutation.mutate(
      {
        uid: savingUid,
        data: { workflow: graph, revision: loadedRevision.current },
      },
      {
        onSuccess: (revision) => {
          if (typeof revision === 'number') loadedRevision.current = revision
          if (savingUid !== useNodeEditorStore.getState().currentWorkflowUid)
            return
          savedCanvas.current = canvasSnapshot(graph)
          skipNextReloadUidRef.current = savingUid
        },
      },
    )
  }, [currentWorkflowUid, updateWorkflowMutation, workflowData, t])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        if (
          (!currentWorkflowUid || workflowData?.workflow) &&
          !updateWorkflowMutation.isPending
        ) {
          onSave()
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    currentWorkflowUid,
    workflowData?.workflow,
    updateWorkflowMutation.isPending,
    onSave,
  ])

  const hasPendingEdits = () =>
    Boolean(currentWorkflowUid) &&
    (updateWorkflowMutation.isPending ||
      loadedWorkflowUidRef.current !== currentWorkflowUid ||
      hasUnsavedChanges())
  return {
    workflowData,
    loadError,
    creating,
    setCreating,
    onSave,
    isSaving: updateWorkflowMutation.isPending,
    hasPendingEdits,
  }
}

function useCanvasEdges(currentWorkflowUid: string) {
  const nodes = useNodeEditorStore((state) => state.nodes)
  const edges = useNodeEditorStore((state) => state.edges)
  const toolUids = useMemo(() => collectToolIds(nodes), [nodes])

  const toolQueries = useQueries({
    queries: toolUids.map((uid) => ({
      queryKey: toolQueryKeys.arg(uid),
      queryFn: () => getToolArg(uid),
      staleTime: 10 * 60 * 1000,
    })),
  })

  const allToolsLoaded =
    toolUids.length === 0 ||
    (toolQueries.length === toolUids.length &&
      toolQueries.every((query) => query.isSuccess))
  const edgeReadinessKey = `${currentWorkflowUid}:${toolUids.join('|')}:${nodes.map((node) => node.id).join('|')}`

  const [edgesReady, setEdgesReady] = useState(false)

  // Tool 节点的 handles 依赖异步 tool args；等 handles commit 到 DOM 后再渲染 edges，避免 React Flow 008 警告。
  useEffect(() => {
    setEdgesReady(false)
    if (!allToolsLoaded || !edgeReadinessKey) {
      return
    }

    let raf2: number | undefined
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setEdgesReady(true))
    })
    return () => {
      cancelAnimationFrame(raf1)
      if (raf2 !== undefined) cancelAnimationFrame(raf2)
    }
  }, [allToolsLoaded, edgeReadinessKey])

  const renderedEdges = useMemo<Edge[]>(
    () => (edgesReady ? edges : []),
    [edges, edgesReady],
  )

  return { edgesReady, allToolsLoaded, renderedEdges }
}

function FlowContent() {
  const t = useTranslations('editor')
  const tProject = useTranslations('Project.detail.breadcrumb')
  const graphInterface = useNodeEditorStore((state) => state.graphInterface)
  const parents = useNodeEditorStore((state) => state.parents)

  const { nodes, edges } = useNodeEditorStore(
    useShallow((state) => ({
      nodes: state.nodes,
      edges: state.edges,
    })),
  )

  const interfaceCanvas = useSubgraphInterface()

  const isOpen = useChatSidebarStore((s) => s.isOpen)
  const { chatSidebarWidth, handleChatResizeStart } = useChatSidebarResize()

  const router = useRouter()
  const searchParams = useSearchParams()
  const projectId = searchParams.get('projectId')
  const currentWorkflowUid = searchParams.get('workflowUid') ?? ''
  const isProjectMode = !!projectId
  const isSubgraphMode = !isProjectMode

  const { fitView } = useReactFlow()
  const { data: projectData } = useProject(projectId ?? '')
  const [clickPosition, setClickPosition] = useState<XYPosition>({ x: 0, y: 0 })
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [interfacePanelOpen, setInterfacePanelOpen] = useState(true)
  const { edgesReady, allToolsLoaded, renderedEdges } =
    useCanvasEdges(currentWorkflowUid)
  const {
    workflowData,
    loadError,
    creating,
    setCreating,
    onSave,
    isSaving,
    hasPendingEdits,
  } = useCanvasDocument(projectId, currentWorkflowUid, allToolsLoaded)
  const isSubmodule = workflowData?.wf_type === WorkflowType.SUBMODULE

  const { onAddNode, onAddExistingCode } = useCanvasInsert(clickPosition)

  // 退出项目或子图管理编辑模式，返回来源页
  const onExit = useCallback(() => {
    if (projectId) {
      router.push(`/project/${projectId}?tab=workflows`)
    } else {
      router.push('/subgraph')
    }
  }, [projectId, router])

  const onBackToParent = useCallback(() => {
    useNodeEditorStore.getState().leaveSubgraph()
    requestAnimationFrame(() => void fitView({ padding: 0.15 }))
  }, [fitView])

  const baseCrumbs = useMemo<PageCrumb[]>(
    () =>
      buildEditorBaseCrumbs({
        isProjectMode,
        isSubgraphMode,
        projectId,
        projectName: projectData?.name,
        projectsLabel: tProject('projects'),
        subgraphManagementLabel: t('subgraph.management.title'),
        editorTitle: t('title'),
        workflowName: workflowData?.name,
      }),
    [
      isProjectMode,
      isSubgraphMode,
      projectId,
      projectData?.name,
      tProject,
      t,
      workflowData?.name,
    ],
  )

  const onAutoLayout = useCallback(
    (mode: WorkflowLayoutMode) => {
      const store = useNodeEditorStore.getState()
      const layouted = layoutSubgraph(store.getGraph(), { mode })
      store.setNodes(layouted.nodes)
      if (layouted.interface) store.setInterface(layouted.interface)
      toast.success(t('layout_complete'))

      requestAnimationFrame(() => {
        void fitView({ padding: 0.15, duration: 500 })
      })
    },
    [fitView, t],
  )

  const onCleanDirtyEdges = useCleanDirtyEdges()

  // 右键菜单 - 记录点击位置并打开菜单
  const onPaneContextMenu = useCallback(
    (event: MouseEvent | React.MouseEvent<Element, MouseEvent>) => {
      event.preventDefault()
      setClickPosition({ x: event.clientX, y: event.clientY })
      setIsMenuOpen(true)
    },
    [],
  )

  // 关闭菜单
  const closeMenu = useCallback(() => {
    setIsMenuOpen(false)
  }, [])

  if (currentWorkflowUid && (!workflowData || (!isProjectMode && !isSubmodule)))
    return (
      <div className='p-6'>{loadError?.message ?? t('no_workflow_loaded')}</div>
    )
  return (
    <SidebarInset className='flex h-screen flex-row overflow-hidden'>
      <div className='flex-1 flex flex-col min-w-0'>
        <header className='flex shrink-0 flex-col'>
          <EditorTopbar
            title={t('title')}
            workflowName={workflowData?.name}
            baseCrumbs={baseCrumbs}
            actions={<ChatSidebarToggle />}
          />

          {creating && <SaveAsDialog open onOpenChange={setCreating} />}
          {/* 工具栏：返回上级 | 文档操作 | 保存 | 画布整理 | 面板切换 | 运行/退出 */}
          <EditorToolbar
            workflowName={workflowData?.name}
            hasLoadedWorkflow={!!currentWorkflowUid || nodes.length > 0}
            isSaving={isSaving}
            isProjectMode={isProjectMode}
            isSubgraphMode={isSubgraphMode}
            isSubmodule={isSubmodule}
            inSubgraph={parents.length > 0}
            hasNodes={nodes.length > 0}
            hasEdges={edges.length > 0}
            edgesReady={edgesReady}
            hasInterface={Boolean(graphInterface)}
            interfacePanelOpen={interfacePanelOpen}
            onBackToParent={onBackToParent}
            onSave={onSave}
            onLayout={onAutoLayout}
            onCleanEdges={onCleanDirtyEdges}
            onToggleInterface={() => setInterfacePanelOpen((open) => !open)}
            onExit={onExit}
          />
        </header>

        {/* React Flow 画布 */}
        <div className='flex min-h-0 flex-1 w-full'>
          <div className='relative min-w-0 flex-1'>
            <SubgraphNavigation
              value={(id) => {
                useNodeEditorStore.getState().enterSubgraph(id)
                requestAnimationFrame(() => void fitView({ padding: 0.15 }))
              }}
            >
              <ReactFlow
                nodes={interfaceCanvas.nodes}
                edges={[...renderedEdges, ...interfaceCanvas.edges]}
                onNodesChange={interfaceCanvas.onNodesChange}
                onEdgesChange={interfaceCanvas.onEdgesChange}
                onConnect={interfaceCanvas.onConnect}
                isValidConnection={interfaceCanvas.isValidConnection}
                onPaneContextMenu={onPaneContextMenu}
                onSelectionContextMenu={onPaneContextMenu}
                onNodeContextMenu={onPaneContextMenu}
                onPaneClick={closeMenu}
                nodeTypes={nodeTypes}
                deleteKeyCode={['Backspace', 'Delete']}
                defaultEdgeOptions={{ animated: true }}
                minZoom={0.05}
                fitView
                className='bg-gray-50'
              >
                <Background
                  variant={BackgroundVariant.Dots}
                  className='bg-gray-100!'
                />
                <Controls />
                <MiniMap nodeStrokeWidth={3} zoomable pannable />
              </ReactFlow>
            </SubgraphNavigation>
          </div>
          {graphInterface && interfacePanelOpen && (
            <SubgraphInterfaceEditor
              onClose={() => setInterfacePanelOpen(false)}
            />
          )}

          {/* 右键菜单 */}
          <PanelMenu
            isOpen={isMenuOpen}
            position={clickPosition}
            onClose={closeMenu}
            onSelectTool={onAddNode}
            onSelectCode={onAddExistingCode}
          />
        </div>
      </div>
      {isOpen && (
        <ChatSidebar
          projectId={projectId ?? undefined}
          workflowUid={currentWorkflowUid || undefined}
          hasUnsavedChangesAction={hasPendingEdits}
          width={chatSidebarWidth}
          onResizeStartAction={handleChatResizeStart}
        />
      )}
    </SidebarInset>
  )
}

export function EditorPageClient() {
  const params = useSearchParams()
  if (!params.get('projectId') && params.get('from') !== 'subgraph')
    return <TemplateLibrary uid={params.get('workflowUid')} />

  return (
    <ReactFlowProvider key={params.toString()}>
      <FlowContent />
    </ReactFlowProvider>
  )
}
