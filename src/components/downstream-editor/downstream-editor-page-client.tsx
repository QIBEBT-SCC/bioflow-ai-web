'use client'

import {
  type Connection,
  type Edge,
  ReactFlowProvider,
  type XYPosition,
} from '@xyflow/react'
import { cn } from 'cn'
import {
  ChevronDownIcon,
  DownloadIcon,
  FileOutputIcon,
  FileTextIcon,
  Loader2Icon,
  LockIcon,
  PackageIcon,
  PanelRightIcon,
  PlayIcon,
  PlusIcon,
} from 'lucide-react'
import { useParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import type React from 'react'
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react'
import { toast } from 'sonner'
import {
  getDownstreamOutputFileBlobUrl,
  getDownstreamOutputFileContent,
  getDownstreamOutputFileUrl,
} from '@/app/actions/downstream'
import { ChatSidebar } from '@/components/chat/chat-sidebar'
import { ChatSidebarToggle } from '@/components/chat/chat-sidebar-toggle'
import { DownstreamEnvDialog } from '@/components/downstream-editor/downstream-env-dialog'
import { DownstreamExportDialog } from '@/components/downstream-editor/downstream-export-dialog'
import {
  DownstreamFlowCanvas,
  type DownstreamFlowCanvasHandle,
} from '@/components/downstream-editor/downstream-flow-canvas'
import { DownstreamImageTab } from '@/components/downstream-editor/downstream-image-tab'
import { DownstreamInspector } from '@/components/downstream-editor/downstream-inspector'
import { DOWNSTREAM_MENU_GROUPS } from '@/components/downstream-editor/downstream-panel-menu'
import { DownstreamTableTab } from '@/components/downstream-editor/downstream-table-tab'
import {
  computeDagreLayout,
  toNodePayload,
} from '@/components/downstream-editor/layout'
import {
  canConnectDownstreamHandles,
  createStarterNodePayload,
  generateUniqueNodeId,
} from '@/components/downstream-editor/node-templates'
import { PageTopbar } from '@/components/layout/page-shell'
import { ArrangeMenu } from '@/components/node-editor/arrange-menu'
import { ReadOnlyProvider } from '@/components/node-editor/read-only-context'
import {
  getRunFileType,
  usesRunTextPreview,
} from '@/components/project/run/file-type'
import { FileViewer } from '@/components/project/run/file-viewer'
import {
  FileSidebarPanel,
  type LeftPanelStatRow,
} from '@/components/project/run/run-left-panel'
import {
  CANVAS_TAB_ID,
  type FileTab,
  RunTabBar,
} from '@/components/project/run/run-tab-bar'
import { TerminalPanel } from '@/components/project/run/run-terminal'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { SidebarInset } from '@/components/ui/sidebar'
import { Skeleton } from '@/components/ui/skeleton'
import { useRunNowMs } from '@/components/workflow/run-duration'
import { RunStatusBadge } from '@/components/workflow/run-status'
import { useChatSidebarResize } from '@/hooks/use-chat-sidebar-resize'
import {
  useDownstreamAvailableInputs,
  useDownstreamEvents,
  useDownstreamNodeLog,
  useDownstreamOutputs,
  useDownstreamRuns,
  useDownstreamWorkflow,
  useExecuteDownstreamWorkflow,
  usePatchDownstreamLayout,
  usePatchDownstreamNode,
  useReplaceDownstreamWorkflow,
} from '@/hooks/use-downstream'
import type { DownstreamNodeCallbacks } from '@/hooks/use-downstream-flow'
import { useProject } from '@/hooks/use-project'
import { ClientApiError } from '@/lib/api-client'
import { formatDurationSeconds } from '@/lib/run-duration'
import type { RunStatus } from '@/lib/status'
import type { WorkflowLayoutMode } from '@/lib/workflow-layout'
import { useChatSidebarStore } from '@/stores/chat-sidebar-store'
import type {
  DownstreamNode,
  DownstreamNodePatch,
  DownstreamNodePosition,
  DownstreamNodeType,
  DownstreamRunStatus,
  DownstreamWorkflowDetail,
} from '@/types/downstream'

type PanelState = {
  leftPanelOpen: boolean
  leftPanelWidth: number
  terminalOpen: boolean
  terminalHeight: number
}

type PanelAction =
  | { type: 'TOGGLE_LEFT_PANEL' }
  | { type: 'OPEN_LEFT_PANEL' }
  | { type: 'SET_LEFT_WIDTH'; width: number }
  | { type: 'TOGGLE_TERMINAL' }
  | { type: 'SET_TERMINAL_HEIGHT'; height: number }

function panelReducer(state: PanelState, action: PanelAction): PanelState {
  switch (action.type) {
    case 'TOGGLE_LEFT_PANEL':
      return { ...state, leftPanelOpen: !state.leftPanelOpen }
    case 'OPEN_LEFT_PANEL':
      return { ...state, leftPanelOpen: true }
    case 'SET_LEFT_WIDTH':
      return { ...state, leftPanelWidth: action.width }
    case 'TOGGLE_TERMINAL':
      return { ...state, terminalOpen: !state.terminalOpen }
    case 'SET_TERMINAL_HEIGHT':
      return { ...state, terminalHeight: action.height }
  }
}

type DownstreamTab = FileTab &
  (
    | { kind: 'file' }
    | {
        kind: 'node_table'
        nodeId: string
      }
    | {
        kind: 'node_image'
        nodeId: string
      }
  )

type TabState = {
  openTabs: DownstreamTab[]
  activeTabId: string
}

type TabAction =
  | { type: 'OPEN_TAB'; tab: DownstreamTab }
  | { type: 'UPDATE_TAB'; id: string; updates: Partial<DownstreamTab> }
  | { type: 'CLOSE_TAB'; id: string }
  | { type: 'SET_ACTIVE'; id: string }

function tabReducer(state: TabState, action: TabAction): TabState {
  switch (action.type) {
    case 'OPEN_TAB':
      return {
        openTabs: [...state.openTabs, action.tab],
        activeTabId: action.tab.id,
      }
    case 'UPDATE_TAB':
      return {
        ...state,
        openTabs: state.openTabs.map((t) =>
          t.id === action.id
            ? ({ ...t, ...action.updates } as DownstreamTab)
            : t,
        ),
      }
    case 'CLOSE_TAB': {
      const closing = state.openTabs.find((t) => t.id === action.id)
      if (closing?.blobUrl) URL.revokeObjectURL(closing.blobUrl)
      const newTabs = state.openTabs.filter((t) => t.id !== action.id)
      let nextActiveId = state.activeTabId
      if (state.activeTabId === action.id) {
        const idx = state.openTabs.findIndex((t) => t.id === action.id)
        nextActiveId = newTabs[idx]?.id ?? newTabs[idx - 1]?.id ?? CANVAS_TAB_ID
      }
      return { openTabs: newTabs, activeTabId: nextActiveId }
    }
    case 'SET_ACTIVE':
      return { ...state, activeTabId: action.id }
  }
}

function toDisplayRunStatus(status: DownstreamRunStatus): RunStatus {
  if (status === 'cancelled') return 'blocked'
  return status
}

function buildNodeCacheKey(
  workflow: DownstreamWorkflowDetail,
  node: DownstreamNode,
): string {
  return `${workflow.revision}:${node.fingerprint ?? ''}:${node.keyword ?? ''}:${node.output ?? ''}:${workflow.latest_run?.uid ?? ''}:${workflow.latest_run?.end_time ?? ''}`
}

function resolveNodeTableSourcePath(node: DownstreamNode): string {
  if (node.type === 'ds_project_file') return node.keyword ?? ''
  if (node.type === 'ds_export') {
    const outPath =
      typeof node.artifact_summary?.output_path === 'string'
        ? node.artifact_summary.output_path
        : node.output
    return outPath ?? ''
  }
  return `.cache/${node.id}.parquet`
}

function DownstreamEditorToolbar({
  isLocked,
  isRunning,
  hasNodes,
  hasEdges,
  inspectorOpen,
  onAddNode,
  onLayout,
  onCleanEdges,
  onOpenOutputs,
  onOpenEnv,
  onOpenExport,
  onToggleInspector,
  onRunAll,
}: {
  isLocked: boolean
  isRunning: boolean
  hasNodes: boolean
  hasEdges: boolean
  inspectorOpen: boolean
  onAddNode: (nodeType: DownstreamNodeType) => void
  onLayout: (mode: WorkflowLayoutMode) => void
  onCleanEdges: () => void
  onOpenOutputs: () => void
  onOpenEnv: () => void
  onOpenExport: () => void
  onToggleInspector: () => void
  onRunAll: () => void
}) {
  const t = useTranslations('Downstream')

  return (
    <div className='flex h-11 items-center gap-1 border-b bg-muted/30 px-3'>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type='button' variant='ghost' size='sm'>
            <FileTextIcon className='size-4' />
            {t('editor.workspaceMenu')}
            <ChevronDownIcon className='size-3.5 text-muted-foreground' />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align='start' className='w-52'>
          <DropdownMenuItem onSelect={onOpenOutputs}>
            <FileOutputIcon />
            {t('editor.outputs')}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={onOpenEnv}>
            <PackageIcon />
            {t('editor.env')}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={onOpenExport}>
            <DownloadIcon />
            {t('editor.export')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type='button' variant='ghost' size='sm' disabled={isLocked}>
            <PlusIcon className='size-4' />
            {t('editor.addNode')}
            <ChevronDownIcon className='size-3.5 text-muted-foreground' />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align='start' className='w-52'>
          {DOWNSTREAM_MENU_GROUPS.map((group, index) => (
            <Fragment key={group.key}>
              {index > 0 && <DropdownMenuSeparator />}
              <DropdownMenuLabel className='text-xs font-normal text-muted-foreground'>
                {t(`menu.${group.key}`)}
              </DropdownMenuLabel>
              {group.items.map((item) => {
                const ItemIcon = item.Icon
                return (
                  <DropdownMenuItem
                    key={item.type}
                    onSelect={() => onAddNode(item.type)}
                  >
                    <ItemIcon />
                    {t(`nodeTypes.${item.type}`)}
                  </DropdownMenuItem>
                )
              })}
            </Fragment>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <Separator orientation='vertical' className='mx-1 h-5!' />

      <ArrangeMenu
        layoutDisabled={isLocked || !hasNodes}
        cleanEdgesDisabled={isLocked || !hasEdges}
        onLayout={onLayout}
        onCleanEdges={onCleanEdges}
      />

      <div className='ml-auto flex items-center gap-2'>
        {!isLocked && (
          <span className='hidden text-xs text-muted-foreground xl:inline'>
            {t('editor.rightClickToAdd')}
          </span>
        )}
        <Button
          type='button'
          variant={inspectorOpen ? 'secondary' : 'ghost'}
          size='sm'
          onClick={onToggleInspector}
          aria-label={t('editor.codeAndLogs')}
        >
          <PanelRightIcon className='size-4' />
          <span className='hidden sm:inline'>{t('editor.codeAndLogs')}</span>
        </Button>

        <Button
          type='button'
          size='sm'
          disabled={isLocked || isRunning}
          onClick={onRunAll}
        >
          {isLocked || isRunning ? (
            <Loader2Icon className='size-4 animate-spin' />
          ) : (
            <PlayIcon className='size-4' />
          )}
          {isLocked || isRunning ? t('editor.running') : t('editor.runAll')}
        </Button>
      </div>
    </div>
  )
}

function DownstreamFlowContent({
  projectListHref,
}: {
  projectListHref: string
}) {
  const t = useTranslations('Downstream')
  const tRunLeft = useTranslations('Project.runDetail.leftPanel')
  const tDuration = useTranslations('task.duration')
  const params = useParams<{ id: string; wfUid: string }>()
  const projectId = params.id
  const wfUid = params.wfUid

  const canvasRef = useRef<DownstreamFlowCanvasHandle>(null)
  const { data: project } = useProject(projectId)
  const {
    data: workflow,
    isLoading,
    refetch: refetchWorkflow,
  } = useDownstreamWorkflow(projectId, wfUid)
  const { data: availableInputs } = useDownstreamAvailableInputs(projectId)
  const {
    data: outputsData,
    refetch: refetchOutputs,
    isFetching: outputsRefreshing,
  } = useDownstreamOutputs(projectId, wfUid)
  const { data: runs = [] } = useDownstreamRuns(projectId, wfUid)
  const { liveNodeStatuses, liveRunning } = useDownstreamEvents(
    projectId,
    wfUid,
  )

  const patchNodeMutation = usePatchDownstreamNode(projectId, wfUid)
  const replaceMutation = useReplaceDownstreamWorkflow(projectId, wfUid)
  const patchLayoutMutation = usePatchDownstreamLayout(projectId, wfUid)
  const executeMutation = useExecuteDownstreamWorkflow(projectId, wfUid)

  const isChatOpen = useChatSidebarStore((s) => s.isOpen)
  const { chatSidebarWidth, handleChatResizeStart } = useChatSidebarResize()

  const [panel, dispatchPanel] = useReducer(panelReducer, {
    leftPanelOpen: true,
    leftPanelWidth: 288,
    terminalOpen: true,
    terminalHeight: 192,
  })
  const { leftPanelOpen, leftPanelWidth, terminalOpen, terminalHeight } = panel

  const isResizingTerminal = useRef(false)
  const startY = useRef(0)
  const startHeight = useRef(0)
  const isResizingLeft = useRef(false)
  const startX = useRef(0)
  const startLeftWidth = useRef(0)
  const leftPanelDidDrag = useRef(false)

  const [tabs, dispatchTabs] = useReducer(tabReducer, {
    openTabs: [],
    activeTabId: CANVAS_TAB_ID,
  })
  const { openTabs, activeTabId } = tabs
  const openTabsRef = useRef(openTabs)
  openTabsRef.current = openTabs
  useEffect(() => {
    return () => {
      for (const tab of openTabsRef.current) {
        if (tab.blobUrl) URL.revokeObjectURL(tab.blobUrl)
      }
    }
  }, [])

  const [inspectorOpen, setInspectorOpen] = useState(false)
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [selectedRunUid, setSelectedRunUid] = useState<string>('')
  const [envOpen, setEnvOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)

  const isLocked = Boolean(workflow?.is_locked || liveRunning)

  const handleTerminalResizeStart = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault()
      isResizingTerminal.current = true
      startY.current = e.clientY
      startHeight.current = terminalHeight

      const onMouseMove = (ev: MouseEvent) => {
        if (!isResizingTerminal.current) return
        const delta = startY.current - ev.clientY
        const height = Math.min(600, Math.max(80, startHeight.current + delta))
        dispatchPanel({ type: 'SET_TERMINAL_HEIGHT', height })
      }

      const onMouseUp = () => {
        isResizingTerminal.current = false
        window.removeEventListener('mousemove', onMouseMove)
        window.removeEventListener('mouseup', onMouseUp)
      }

      window.addEventListener('mousemove', onMouseMove)
      window.addEventListener('mouseup', onMouseUp)
    },
    [terminalHeight],
  )

  const handleLeftPanelResizeStart = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault()
      isResizingLeft.current = true
      leftPanelDidDrag.current = false
      startX.current = e.clientX
      startLeftWidth.current = leftPanelWidth

      const onMouseMove = (ev: MouseEvent) => {
        if (!isResizingLeft.current) return
        const delta = ev.clientX - startX.current
        if (Math.abs(delta) > 3) leftPanelDidDrag.current = true
        const width = Math.min(
          520,
          Math.max(160, startLeftWidth.current + delta),
        )
        dispatchPanel({ type: 'SET_LEFT_WIDTH', width })
      }

      const onMouseUp = () => {
        isResizingLeft.current = false
        window.removeEventListener('mousemove', onMouseMove)
        window.removeEventListener('mouseup', onMouseUp)
      }

      window.addEventListener('mousemove', onMouseMove)
      window.addEventListener('mouseup', onMouseUp)
    },
    [leftPanelWidth],
  )

  const handleLeftPanelToggle = useCallback(() => {
    if (leftPanelDidDrag.current) return
    dispatchPanel({ type: 'TOGGLE_LEFT_PANEL' })
  }, [])

  const handleToggleTerminal = useCallback(
    () => dispatchPanel({ type: 'TOGGLE_TERMINAL' }),
    [],
  )

  const handleOpenOutputsSidebar = useCallback(() => {
    dispatchPanel({ type: 'OPEN_LEFT_PANEL' })
    void refetchOutputs()
  }, [refetchOutputs])

  const handleTabSelect = useCallback(
    (id: string) => dispatchTabs({ type: 'SET_ACTIVE', id }),
    [],
  )

  const handleTabClose = useCallback(
    (id: string) => dispatchTabs({ type: 'CLOSE_TAB', id }),
    [],
  )

  const handleSelectFile = useCallback(
    async (path: string) => {
      const name = path.split('/').pop() ?? path
      if (openTabs.some((tab) => tab.id === path)) {
        dispatchTabs({ type: 'SET_ACTIVE', id: path })
        return
      }
      const fileType = getRunFileType(name)
      const textPreview = usesRunTextPreview(name, fileType)
      const needsContent =
        textPreview || fileType === 'json' || fileType === 'image'
      dispatchTabs({
        type: 'OPEN_TAB',
        tab: {
          kind: 'file',
          id: path,
          path,
          name,
          fileType,
          loading: needsContent,
        },
      })
      if (!needsContent) return
      try {
        if (fileType === 'image') {
          const blobUrl = await getDownstreamOutputFileBlobUrl(
            projectId,
            wfUid,
            path,
          )
          dispatchTabs({
            type: 'UPDATE_TAB',
            id: path,
            updates: { loading: false, blobUrl },
          })
        } else {
          const content = await getDownstreamOutputFileContent(
            projectId,
            wfUid,
            path,
          )
          dispatchTabs({
            type: 'UPDATE_TAB',
            id: path,
            updates: { loading: false, content },
          })
        }
      } catch (err) {
        dispatchTabs({
          type: 'UPDATE_TAB',
          id: path,
          updates: { loading: false, error: String(err) },
        })
      }
    },
    [openTabs, projectId, wfUid],
  )

  const handleOpenNodeTable = useCallback((node: DownstreamNode) => {
    const tabId = `table:${node.id}`
    if (openTabsRef.current.some((tab) => tab.id === tabId)) {
      dispatchTabs({ type: 'SET_ACTIVE', id: tabId })
      return
    }
    dispatchTabs({
      type: 'OPEN_TAB',
      tab: {
        kind: 'node_table',
        id: tabId,
        path: resolveNodeTableSourcePath(node),
        name: node.label || node.id,
        fileType: 'table',
        nodeId: node.id,
      },
    })
  }, [])

  const handleOpenNodeImage = useCallback((node: DownstreamNode) => {
    const tabId = `image:${node.id}`
    if (openTabsRef.current.some((tab) => tab.id === tabId)) {
      dispatchTabs({ type: 'SET_ACTIVE', id: tabId })
      return
    }
    const outputPath =
      (typeof node.artifact_summary?.output_path === 'string'
        ? node.artifact_summary.output_path
        : node.output) || `outputs/${node.id}.png`
    dispatchTabs({
      type: 'OPEN_TAB',
      tab: {
        kind: 'node_image',
        id: tabId,
        path: outputPath,
        name: node.label || node.id,
        fileType: 'image',
        nodeId: node.id,
      },
    })
  }, [])

  const notifyConflictOrError = useCallback(
    (error: unknown, fallback: string) => {
      if (error instanceof ClientApiError && error.status === 409) {
        toast.error(t('editor.conflictNotice'), {
          action: {
            label: t('editor.reload'),
            onClick: () => void refetchWorkflow(),
          },
        })
        return
      }
      toast.error(error instanceof Error ? error.message : fallback)
    },
    [refetchWorkflow, t],
  )

  const handlePatchNode = useCallback(
    async (nodeId: string, patch: DownstreamNodePatch) => {
      if (!workflow || isLocked) return
      try {
        await patchNodeMutation.mutateAsync({
          nodeId,
          patch,
          ifMatch: workflow.revision,
        })
      } catch (error) {
        notifyConflictOrError(error, t('editor.saveFailed'))
        throw error
      }
    },
    [workflow, isLocked, patchNodeMutation, notifyConflictOrError, t],
  )

  const handleRunWorkflow = useCallback(
    async (
      mode: 'full' | 'single_node' | 'from_node',
      targetNodeId?: string,
    ) => {
      if (!workflow || isLocked) return
      try {
        await executeMutation.mutateAsync({
          mode,
          target_node_id: targetNodeId ?? null,
        })
        toast.success(t('editor.runDispatched'))
      } catch (error) {
        notifyConflictOrError(error, t('editor.runFailed'))
      }
    },
    [workflow, isLocked, executeMutation, notifyConflictOrError, t],
  )

  const handlePersistLayout = useCallback(
    (nextLayout: Record<string, DownstreamNodePosition>) => {
      if (isLocked) return
      void patchLayoutMutation
        .mutateAsync(nextLayout)
        .catch((error) => notifyConflictOrError(error, t('editor.saveFailed')))
    },
    [isLocked, patchLayoutMutation, notifyConflictOrError, t],
  )

  const handleAddNode = useCallback(
    async (nodeType: DownstreamNodeType, customPosition?: XYPosition) => {
      if (!workflow || isLocked) return
      const currentLayout = canvasRef.current?.getLayout() ?? workflow.ui_layout
      const newId = generateUniqueNodeId(nodeType, workflow.nodes)
      const starter = createStarterNodePayload(nodeType, newId)
      const nextX =
        Math.max(0, ...Object.values(currentLayout).map((p) => p.x)) + 360
      const position = customPosition
        ? {
            x: Math.round(customPosition.x),
            y: Math.round(customPosition.y),
          }
        : {
            x: workflow.nodes.length === 0 ? 40 : nextX,
            y: 120,
          }
      const nextLayout = {
        ...currentLayout,
        [newId]: position,
      }
      try {
        await replaceMutation.mutateAsync({
          ifMatch: workflow.revision,
          data: {
            name: workflow.name,
            description: workflow.description,
            nodes: [...workflow.nodes.map(toNodePayload), starter],
            edges: workflow.edges,
            ui_layout: nextLayout,
          },
        })
        setSelectedNodeId(newId)
        setInspectorOpen(true)
        requestAnimationFrame(() => canvasRef.current?.selectNode(newId))
        toast.success(t('editor.nodeAdded'))
      } catch (error) {
        notifyConflictOrError(error, t('editor.saveFailed'))
      }
    },
    [workflow, isLocked, replaceMutation, notifyConflictOrError, t],
  )

  const handleAddNodeAtPosition = useCallback(
    (nodeType: DownstreamNodeType, position: XYPosition) => {
      void handleAddNode(nodeType, position)
    },
    [handleAddNode],
  )

  const handleDeleteNode = useCallback(
    async (nodeId: string) => {
      if (!workflow || isLocked) return
      const currentLayout = canvasRef.current?.getLayout() ?? workflow.ui_layout
      const nextNodes = workflow.nodes
        .filter((n) => n.id !== nodeId)
        .map(toNodePayload)
      const nextEdges = workflow.edges.filter(
        (e) => e.source_node !== nodeId && e.target_node !== nodeId,
      )
      const nextLayout = { ...currentLayout }
      delete nextLayout[nodeId]
      try {
        await replaceMutation.mutateAsync({
          ifMatch: workflow.revision,
          data: {
            name: workflow.name,
            description: workflow.description,
            nodes: nextNodes,
            edges: nextEdges,
            ui_layout: nextLayout,
          },
        })
        if (selectedNodeId === nodeId) setSelectedNodeId(null)
        dispatchTabs({ type: 'CLOSE_TAB', id: `table:${nodeId}` })
        dispatchTabs({ type: 'CLOSE_TAB', id: `image:${nodeId}` })
      } catch (error) {
        notifyConflictOrError(error, t('editor.saveFailed'))
      }
    },
    [
      workflow,
      isLocked,
      replaceMutation,
      selectedNodeId,
      notifyConflictOrError,
      t,
    ],
  )

  const handleConnect = useCallback(
    async (connection: Connection) => {
      if (!workflow || isLocked) return
      const srcNode = workflow.nodes.find((n) => n.id === connection.source)
      const dstNode = workflow.nodes.find((n) => n.id === connection.target)
      if (
        !canConnectDownstreamHandles(
          srcNode,
          connection.sourceHandle,
          dstNode,
          connection.targetHandle,
        )
      ) {
        toast.error(t('editor.incompatibleHandles'))
        return
      }
      const currentLayout = canvasRef.current?.getLayout() ?? workflow.ui_layout
      const nextEdges = [
        ...workflow.edges.filter(
          (e) =>
            !(
              e.target_node === connection.target &&
              e.target_handle === connection.targetHandle
            ),
        ),
        {
          source_node: connection.source ?? '',
          source_handle: connection.sourceHandle ?? '',
          target_node: connection.target ?? '',
          target_handle: connection.targetHandle ?? '',
        },
      ]
      try {
        await replaceMutation.mutateAsync({
          ifMatch: workflow.revision,
          data: {
            name: workflow.name,
            description: workflow.description,
            nodes: workflow.nodes.map(toNodePayload),
            edges: nextEdges,
            ui_layout: currentLayout,
          },
        })
      } catch (error) {
        notifyConflictOrError(error, t('editor.saveFailed'))
      }
    },
    [workflow, isLocked, replaceMutation, notifyConflictOrError, t],
  )

  const handleEdgesDelete = useCallback(
    async (deletedEdges: Edge[]) => {
      if (!workflow || isLocked || deletedEdges.length === 0) return
      const currentLayout = canvasRef.current?.getLayout() ?? workflow.ui_layout
      const deletedKeys = new Set(deletedEdges.map((edge) => edge.id))
      const nextEdges = workflow.edges.filter(
        (e) =>
          !deletedKeys.has(
            `${e.source_node}.${e.source_handle}->${e.target_node}.${e.target_handle}`,
          ),
      )
      try {
        await replaceMutation.mutateAsync({
          ifMatch: workflow.revision,
          data: {
            name: workflow.name,
            description: workflow.description,
            nodes: workflow.nodes.map(toNodePayload),
            edges: nextEdges,
            ui_layout: currentLayout,
          },
        })
      } catch (error) {
        notifyConflictOrError(error, t('editor.saveFailed'))
      }
    },
    [workflow, isLocked, replaceMutation, notifyConflictOrError, t],
  )

  const handleConnectCallback = useCallback(
    (connection: Connection) => {
      void handleConnect(connection)
    },
    [handleConnect],
  )

  const handleEdgesDeleteCallback = useCallback(
    (edges: Edge[]) => {
      void handleEdgesDelete(edges)
    },
    [handleEdgesDelete],
  )

  const handleAutoLayout = useCallback(
    async (mode: WorkflowLayoutMode = 'standard') => {
      if (!workflow || isLocked) return
      const nextLayout = computeDagreLayout(
        workflow.nodes,
        workflow.edges,
        {},
        { forceAll: true, mode },
      )
      canvasRef.current?.applyLayout(nextLayout)
      try {
        await patchLayoutMutation.mutateAsync(nextLayout)
        toast.success(t('editor.layoutComplete'))
      } catch (error) {
        notifyConflictOrError(error, t('editor.saveFailed'))
      }
    },
    [workflow, isLocked, patchLayoutMutation, notifyConflictOrError, t],
  )

  const handleCleanDirtyEdges = useCallback(async () => {
    if (!workflow || isLocked) return
    const currentLayout = canvasRef.current?.getLayout() ?? workflow.ui_layout
    const nodesById = new Map(workflow.nodes.map((n) => [n.id, n]))
    const seen = new Set<string>()
    const cleanEdges = workflow.edges.filter((edge) => {
      const src = nodesById.get(edge.source_node)
      const dst = nodesById.get(edge.target_node)
      if (!src || !dst) return false
      const hasSource = src.output_handles.some(
        (h) => h.name === edge.source_handle,
      )
      const hasTarget = dst.input_handles.some(
        (h) => h.name === edge.target_handle,
      )
      if (!hasSource || !hasTarget) return false
      const key = `${edge.source_node}.${edge.source_handle}->${edge.target_node}.${edge.target_handle}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })

    const removedCount = workflow.edges.length - cleanEdges.length
    if (removedCount === 0) {
      toast.info(t('editor.noDirtyEdges'))
      return
    }

    try {
      await replaceMutation.mutateAsync({
        ifMatch: workflow.revision,
        data: {
          name: workflow.name,
          description: workflow.description,
          nodes: workflow.nodes.map(toNodePayload),
          edges: cleanEdges,
          ui_layout: currentLayout,
        },
      })
      toast.success(t('editor.dirtyEdgesRemoved', { count: removedCount }))
    } catch (error) {
      notifyConflictOrError(error, t('editor.saveFailed'))
    }
  }, [workflow, isLocked, replaceMutation, notifyConflictOrError, t])

  const nodeCallbacks = useMemo<DownstreamNodeCallbacks>(
    () => ({
      onPatchNode: handlePatchNode,
      onRunNode: (nodeId, mode) => void handleRunWorkflow(mode, nodeId),
      onDeleteNode: (nodeId) => void handleDeleteNode(nodeId),
      onOpenTable: handleOpenNodeTable,
      onOpenImage: handleOpenNodeImage,
      onOpenInspector: (nodeId) => {
        setSelectedNodeId(nodeId)
        canvasRef.current?.selectNode(nodeId)
        setInspectorOpen(true)
      },
      onOpenOutputs: handleOpenOutputsSidebar,
    }),
    [
      handlePatchNode,
      handleRunWorkflow,
      handleDeleteNode,
      handleOpenNodeTable,
      handleOpenNodeImage,
      handleOpenOutputsSidebar,
    ],
  )

  const selectedNode = useMemo(
    () => workflow?.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [workflow, selectedNodeId],
  )

  const activeLogNode = useMemo(() => {
    if (!workflow) return null
    if (selectedNodeId) {
      return workflow.nodes.find((n) => n.id === selectedNodeId) ?? null
    }
    const runningNode = workflow.nodes.find(
      (n) => liveNodeStatuses[n.id] === 'running',
    )
    if (runningNode) return runningNode
    return workflow.nodes.find((n) => n.freshness === 'failed') ?? null
  }, [workflow, selectedNodeId, liveNodeStatuses])

  const effectiveRunUid = selectedRunUid || runs[0]?.uid || ''
  const isActiveLogNodeRunning = Boolean(
    activeLogNode && liveNodeStatuses[activeLogNode.id] === 'running',
  )
  const { data: nodeLog, isLoading: logLoading } = useDownstreamNodeLog(
    projectId,
    wfUid,
    effectiveRunUid || null,
    activeLogNode?.id ?? null,
    { enabled: terminalOpen, isStreaming: isActiveLogNodeRunning },
  )

  const terminalTitle = activeLogNode
    ? t('terminal.nodeTitle', {
        node: activeLogNode.label || activeLogNode.id,
      })
    : t('terminal.selectNode')

  const terminalHeaderExtra =
    runs.length > 0 ? (
      <Select value={effectiveRunUid} onValueChange={setSelectedRunUid}>
        <SelectTrigger
          size='sm'
          className='h-6 w-48 border-border/70 bg-background/80 font-mono text-[11px] text-foreground'
        >
          <SelectValue placeholder={t('terminal.noRuns')} />
        </SelectTrigger>
        <SelectContent>
          {runs.map((run) => (
            <SelectItem
              key={run.uid}
              value={run.uid}
              className='font-mono text-xs'
            >
              {run.uid.slice(0, 8)} · {t(`runStatus.${run.status}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    ) : null

  const terminalContent = (() => {
    if (!activeLogNode || !effectiveRunUid) return ''
    if (logLoading) return t('terminal.loadingLog')
    return nodeLog?.content || t('terminal.emptyLog')
  })()

  const latestRun = workflow?.latest_run ?? null
  const isLatestRunActive = Boolean(
    liveRunning ||
      (latestRun &&
        (latestRun.status === 'pending' || latestRun.status === 'running')),
  )
  const nowMs = useRunNowMs(isLatestRunActive)

  const leftStatsRows = useMemo<LeftPanelStatRow[]>(() => {
    if (!workflow) return []
    const runningCount = Object.values(liveNodeStatuses).filter(
      (s) => s === 'running',
    ).length
    const freshCount = workflow.nodes.filter(
      (n) => n.freshness === 'fresh',
    ).length
    const staleCount = workflow.nodes.filter(
      (n) => n.freshness === 'stale',
    ).length
    const failedCount = workflow.nodes.filter(
      (n) => n.freshness === 'failed',
    ).length

    let durationText = '--'
    if (latestRun?.start_time) {
      const startMs = Date.parse(latestRun.start_time)
      const endMs = latestRun.end_time ? Date.parse(latestRun.end_time) : nowMs
      if (Number.isFinite(startMs) && Number.isFinite(endMs)) {
        const seconds = Math.max(0, (endMs - startMs) / 1000)
        durationText = formatDurationSeconds(seconds, (key, values) =>
          tDuration(key, values),
        )
      }
    }

    return [
      {
        label: tRunLeft('status'),
        value: latestRun ? (
          <RunStatusBadge
            status={toDisplayRunStatus(latestRun.status)}
            label={t(`runStatus.${latestRun.status}`)}
          />
        ) : (
          '--'
        ),
      },
      {
        label: t('leftPanel.totalNodes'),
        value: workflow.nodes.length,
      },
      {
        label: t('leftPanel.runningNodes'),
        value: runningCount,
      },
      {
        label: t('leftPanel.freshNodes'),
        value: freshCount,
      },
      {
        label: t('leftPanel.staleNodes'),
        value: staleCount,
      },
      {
        label: t('leftPanel.failedNodes'),
        value: failedCount,
      },
      {
        label: tRunLeft('duration'),
        value: durationText,
      },
    ]
  }, [workflow, liveNodeStatuses, latestRun, nowMs, t, tRunLeft, tDuration])

  const breadcrumbs = [
    { label: t('editor.projects'), href: projectListHref },
    {
      label: project?.name ?? '…',
      href: `/project/${projectId}`,
    },
    { label: workflow?.name ?? '…' },
  ]

  if (isLoading || !workflow) {
    return (
      <SidebarInset className='flex h-screen flex-col overflow-hidden'>
        <PageTopbar breadcrumbs={breadcrumbs} actions={<ChatSidebarToggle />} />
        <div className='flex flex-1 flex-col gap-4 p-6'>
          <Skeleton className='h-12 w-full rounded-xl' />
          <Skeleton className='flex-1 rounded-xl' />
        </div>
      </SidebarInset>
    )
  }

  return (
    <SidebarInset className='flex h-screen flex-row overflow-hidden'>
      <div className='flex min-h-0 min-w-0 flex-1 flex-col'>
        <header className='flex shrink-0 flex-col'>
          <PageTopbar
            breadcrumbs={breadcrumbs}
            actions={<ChatSidebarToggle />}
          />

          <DownstreamEditorToolbar
            isLocked={isLocked}
            isRunning={executeMutation.isPending}
            hasNodes={workflow.nodes.length > 0}
            hasEdges={workflow.edges.length > 0}
            inspectorOpen={inspectorOpen}
            onAddNode={(nodeType) => void handleAddNode(nodeType)}
            onLayout={(mode) => void handleAutoLayout(mode)}
            onCleanEdges={() => void handleCleanDirtyEdges()}
            onOpenOutputs={handleOpenOutputsSidebar}
            onOpenEnv={() => setEnvOpen(true)}
            onOpenExport={() => setExportOpen(true)}
            onToggleInspector={() => setInspectorOpen((open) => !open)}
            onRunAll={() => void handleRunWorkflow('full')}
          />
        </header>

        {isLocked && (
          <Alert
            variant='info'
            className='shrink-0 rounded-none border-x-0 border-t-0 py-2'
          >
            <LockIcon className='size-4' />
            <AlertDescription className='text-xs'>
              {t('editor.lockedBanner')}
            </AlertDescription>
          </Alert>
        )}

        <div className='flex min-h-0 flex-1 overflow-hidden'>
          <FileSidebarPanel
            statsRows={leftStatsRows}
            files={outputsData?.items}
            emptyFilesText={t('leftPanel.emptyOutputs')}
            selectedFile={
              activeTabId !== CANVAS_TAB_ID ? activeTabId : undefined
            }
            onSelectFile={(path) => void handleSelectFile(path)}
            onRefreshFiles={() => void refetchOutputs()}
            filesRefreshing={outputsRefreshing}
            isOpen={leftPanelOpen}
            width={leftPanelWidth}
            onToggle={handleLeftPanelToggle}
            onResizeStart={handleLeftPanelResizeStart}
          />

          <div className='flex min-h-0 min-w-0 flex-1 flex-col'>
            <RunTabBar
              activeTabId={activeTabId}
              openTabs={openTabs}
              onTabSelect={handleTabSelect}
              onTabClose={handleTabClose}
            />

            <div
              className={cn(
                'flex min-h-0 flex-1 flex-col',
                activeTabId !== CANVAS_TAB_ID && 'hidden',
              )}
            >
              <div className='flex min-h-0 w-full flex-1'>
                <DownstreamFlowCanvas
                  ref={canvasRef}
                  projectId={projectId}
                  wfUid={wfUid}
                  workflow={workflow}
                  liveNodeStatuses={liveNodeStatuses}
                  availableInputs={availableInputs}
                  isLocked={isLocked}
                  onSelectNode={setSelectedNodeId}
                  onAddNodeAtPosition={handleAddNodeAtPosition}
                  onPersistLayout={handlePersistLayout}
                  onConnect={handleConnectCallback}
                  onEdgesDelete={handleEdgesDeleteCallback}
                  nodeCallbacks={nodeCallbacks}
                />

                {inspectorOpen && (
                  <ReadOnlyProvider value={isLocked}>
                    <DownstreamInspector
                      projectId={projectId}
                      node={selectedNode}
                      revision={workflow.revision}
                      onPatchNodeAction={handlePatchNode}
                      onClose={() => setInspectorOpen(false)}
                    />
                  </ReadOnlyProvider>
                )}
              </div>

              <TerminalPanel
                title={terminalTitle}
                headerExtra={terminalHeaderExtra}
                content={terminalContent}
                isStreaming={isActiveLogNodeRunning}
                isOpen={terminalOpen}
                onToggle={handleToggleTerminal}
                height={terminalHeight}
                onResizeStart={handleTerminalResizeStart}
              />
            </div>

            {openTabs.map((tab) => {
              const targetNode =
                tab.kind === 'node_table' || tab.kind === 'node_image'
                  ? workflow.nodes.find((n) => n.id === tab.nodeId)
                  : undefined
              return (
                <div
                  key={tab.id}
                  className={cn(
                    'flex-1 overflow-hidden',
                    activeTabId !== tab.id && 'hidden',
                  )}
                >
                  {tab.kind === 'node_table' ? (
                    <DownstreamTableTab
                      projectId={projectId}
                      wfUid={wfUid}
                      nodeId={tab.nodeId}
                      nodeLabel={targetNode?.label ?? tab.name}
                      sourcePath={
                        targetNode
                          ? resolveNodeTableSourcePath(targetNode)
                          : tab.path
                      }
                      cacheKey={
                        targetNode
                          ? buildNodeCacheKey(workflow, targetNode)
                          : workflow.revision
                      }
                      freshness={targetNode?.freshness ?? 'missing'}
                      active={activeTabId === tab.id}
                    />
                  ) : tab.kind === 'node_image' ? (
                    <DownstreamImageTab
                      projectId={projectId}
                      wfUid={wfUid}
                      nodeId={tab.nodeId}
                      nodeLabel={targetNode?.label ?? tab.name}
                      outputPath={
                        (targetNode &&
                          (typeof targetNode.artifact_summary?.output_path ===
                          'string'
                            ? targetNode.artifact_summary.output_path
                            : targetNode.output)) ||
                        tab.path
                      }
                      cacheKey={
                        targetNode
                          ? buildNodeCacheKey(workflow, targetNode)
                          : workflow.revision
                      }
                      freshness={targetNode?.freshness ?? 'missing'}
                    />
                  ) : (
                    <FileViewer
                      fileName={tab.name}
                      fileType={tab.fileType}
                      path={tab.path}
                      viewUrl={getDownstreamOutputFileUrl(
                        projectId,
                        wfUid,
                        tab.path,
                        false,
                      )}
                      downloadUrl={getDownstreamOutputFileUrl(
                        projectId,
                        wfUid,
                        tab.path,
                        true,
                      )}
                      active={activeTabId === tab.id}
                      content={tab.content}
                      blobUrl={tab.blobUrl}
                      loading={tab.loading}
                      error={tab.error}
                    />
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {isChatOpen && (
        <ChatSidebar
          projectId={projectId}
          downstreamWorkflowUid={wfUid}
          width={chatSidebarWidth}
          onResizeStartAction={handleChatResizeStart}
        />
      )}

      <DownstreamEnvDialog
        key={`${workflow.revision}:${String(envOpen)}`}
        projectId={projectId}
        workflow={workflow}
        isLocked={isLocked}
        open={envOpen}
        onOpenChangeAction={setEnvOpen}
      />

      <DownstreamExportDialog
        projectId={projectId}
        workflow={workflow}
        open={exportOpen}
        onOpenChangeAction={setExportOpen}
      />
    </SidebarInset>
  )
}

export function DownstreamEditorPageClient({
  projectListHref,
}: {
  projectListHref: string
}) {
  return (
    <ReactFlowProvider>
      <DownstreamFlowContent projectListHref={projectListHref} />
    </ReactFlowProvider>
  )
}
