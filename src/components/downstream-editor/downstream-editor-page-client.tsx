'use client'

import {
  Background,
  BackgroundVariant,
  type Connection,
  Controls,
  type Edge,
  type NodeChange,
  type NodeTypes,
  ReactFlow,
  ReactFlowProvider,
} from '@xyflow/react'
import {
  BotIcon,
  CheckCircle2Icon,
  Code2Icon,
  DownloadIcon,
  FileOutputIcon,
  LayoutGridIcon,
  Loader2Icon,
  LockIcon,
  PackageIcon,
  PlayIcon,
  PlusIcon,
} from 'lucide-react'
import { useParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useCallback, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { ChatSidebar } from '@/components/chat/chat-sidebar'
import { DownstreamEnvDialog } from '@/components/downstream-editor/downstream-env-dialog'
import { DownstreamExportDialog } from '@/components/downstream-editor/downstream-export-dialog'
import { DownstreamImageDialog } from '@/components/downstream-editor/downstream-image-dialog'
import { DownstreamInspector } from '@/components/downstream-editor/downstream-inspector'
import {
  type DownstreamFlowNode,
  DownstreamFlowNodeCard,
  type UpstreamColumnOption,
} from '@/components/downstream-editor/downstream-node'
import { DownstreamOutputsDrawer } from '@/components/downstream-editor/downstream-outputs-drawer'
import { DownstreamTableDrawer } from '@/components/downstream-editor/downstream-table-drawer'
import {
  computeDagreLayout,
  toNodePayload,
} from '@/components/downstream-editor/layout'
import {
  canConnectDownstreamHandles,
  createStarterNodePayload,
  DOWNSTREAM_NODE_TYPES,
  generateUniqueNodeId,
} from '@/components/downstream-editor/node-templates'
import { PageTopbar } from '@/components/layout/page-shell'
import { ReadOnlyProvider } from '@/components/node-editor/read-only-context'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { SidebarInset } from '@/components/ui/sidebar'
import { Skeleton } from '@/components/ui/skeleton'
import { useChatSidebarResize } from '@/hooks/use-chat-sidebar-resize'
import {
  useDownstreamAvailableInputs,
  useDownstreamEvents,
  useDownstreamWorkflow,
  useExecuteDownstreamWorkflow,
  usePatchDownstreamLayout,
  usePatchDownstreamNode,
  useReplaceDownstreamWorkflow,
} from '@/hooks/use-downstream'
import { useProject } from '@/hooks/use-project'
import { ClientApiError } from '@/lib/api-client'
import { statusToneClasses } from '@/lib/status'
import type {
  DownstreamNode,
  DownstreamNodePatch,
  DownstreamNodePosition,
  DownstreamNodeType,
  DownstreamWorkflowDetail,
} from '@/types/downstream'

function buildArtifactCacheKey(
  workflow: DownstreamWorkflowDetail,
  node: DownstreamNode,
): string {
  return `${workflow.revision}:${node.fingerprint ?? ''}:${workflow.latest_run?.uid ?? ''}:${workflow.latest_run?.end_time ?? ''}`
}

function collectUpstreamColumns(
  workflow: DownstreamWorkflowDetail,
  nodeId: string,
): UpstreamColumnOption[] {
  const nodesById = new Map(workflow.nodes.map((item) => [item.id, item]))
  const seen = new Set<string>()
  const columns: UpstreamColumnOption[] = []
  for (const edge of workflow.edges) {
    if (edge.target_node !== nodeId) continue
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
  return columns
}

const nodeTypes: NodeTypes = {
  downstreamNode: DownstreamFlowNodeCard,
}

type RightPanelMode = 'closed' | 'inspector' | 'chat'

export function DownstreamEditorPageClient({
  projectListHref,
}: {
  projectListHref: string
}) {
  const t = useTranslations('Downstream')
  const params = useParams<{ id: string; wfUid: string }>()
  const projectId = params.id
  const wfUid = params.wfUid

  const { data: project } = useProject(projectId)
  const {
    data: workflow,
    isLoading,
    refetch: refetchWorkflow,
  } = useDownstreamWorkflow(projectId, wfUid)
  const { data: availableInputs } = useDownstreamAvailableInputs(projectId)
  const { liveNodeStatuses, liveRunning } = useDownstreamEvents(
    projectId,
    wfUid,
  )

  const patchNodeMutation = usePatchDownstreamNode(projectId, wfUid)
  const replaceMutation = useReplaceDownstreamWorkflow(projectId, wfUid)
  const patchLayoutMutation = usePatchDownstreamLayout(projectId, wfUid)
  const executeMutation = useExecuteDownstreamWorkflow(projectId, wfUid)

  const { chatSidebarWidth, handleChatResizeStart } = useChatSidebarResize()
  const [rightPanel, setRightPanel] = useState<RightPanelMode>('chat')
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [tableTargetNodeId, setTableTargetNodeId] = useState<string | null>(
    null,
  )
  const [imageTargetNodeId, setImageTargetNodeId] = useState<string | null>(
    null,
  )
  const [envOpen, setEnvOpen] = useState(false)
  const [outputsOpen, setOutputsOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [dragState, setDragState] = useState<{
    revision: string
    positions: Record<string, DownstreamNodePosition>
  } | null>(null)

  const isLocked = Boolean(workflow?.is_locked || liveRunning)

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

  const resolvedLayout = useMemo(() => {
    if (!workflow) return {}
    const computed = computeDagreLayout(
      workflow.nodes,
      workflow.edges,
      workflow.ui_layout,
    )
    const activeDrag =
      dragState?.revision === workflow.revision ? dragState.positions : {}
    return { ...computed, ...activeDrag }
  }, [workflow, dragState])

  const handleAddNode = useCallback(
    async (nodeType: DownstreamNodeType) => {
      if (!workflow || isLocked) return
      const newId = generateUniqueNodeId(nodeType, workflow.nodes)
      const starter = createStarterNodePayload(nodeType, newId)
      const nextX =
        Math.max(0, ...Object.values(resolvedLayout).map((p) => p.x)) + 360
      const nextLayout = {
        ...resolvedLayout,
        [newId]: {
          x: workflow.nodes.length === 0 ? 40 : nextX,
          y: 120,
        },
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
        setRightPanel('inspector')
      } catch (error) {
        notifyConflictOrError(error, t('editor.saveFailed'))
      }
    },
    [
      workflow,
      isLocked,
      resolvedLayout,
      replaceMutation,
      notifyConflictOrError,
      t,
    ],
  )

  const handleDeleteNode = useCallback(
    async (nodeId: string) => {
      if (!workflow || isLocked) return
      const nextNodes = workflow.nodes
        .filter((n) => n.id !== nodeId)
        .map(toNodePayload)
      const nextEdges = workflow.edges.filter(
        (e) => e.source_node !== nodeId && e.target_node !== nodeId,
      )
      const nextLayout = { ...resolvedLayout }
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
      } catch (error) {
        notifyConflictOrError(error, t('editor.saveFailed'))
      }
    },
    [
      workflow,
      isLocked,
      resolvedLayout,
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
            ui_layout: resolvedLayout,
          },
        })
      } catch (error) {
        notifyConflictOrError(error, t('editor.saveFailed'))
      }
    },
    [
      workflow,
      isLocked,
      replaceMutation,
      resolvedLayout,
      notifyConflictOrError,
      t,
    ],
  )

  const handleEdgesDelete = useCallback(
    async (deletedEdges: Edge[]) => {
      if (!workflow || isLocked || deletedEdges.length === 0) return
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
            ui_layout: resolvedLayout,
          },
        })
      } catch (error) {
        notifyConflictOrError(error, t('editor.saveFailed'))
      }
    },
    [
      workflow,
      isLocked,
      replaceMutation,
      resolvedLayout,
      notifyConflictOrError,
      t,
    ],
  )

  const handleAutoLayout = useCallback(async () => {
    if (!workflow || isLocked) return
    const nextLayout = computeDagreLayout(
      workflow.nodes,
      workflow.edges,
      {},
      {
        forceAll: true,
      },
    )
    setDragState({ revision: workflow.revision, positions: nextLayout })
    try {
      await patchLayoutMutation.mutateAsync(nextLayout)
      await refetchWorkflow()
    } catch (error) {
      notifyConflictOrError(error, t('editor.saveFailed'))
    }
  }, [
    workflow,
    isLocked,
    patchLayoutMutation,
    refetchWorkflow,
    notifyConflictOrError,
    t,
  ])

  const flowNodes = useMemo<DownstreamFlowNode[]>(() => {
    if (!workflow) return []
    return workflow.nodes.map((node) => ({
      id: node.id,
      type: 'downstreamNode',
      position: resolvedLayout[node.id] ?? { x: 0, y: 0 },
      selected: node.id === selectedNodeId,
      data: {
        projectId,
        wfUid,
        cacheKey: buildArtifactCacheKey(workflow, node),
        node,
        liveStatus: liveNodeStatuses[node.id],
        availableInputs,
        upstreamColumns: collectUpstreamColumns(workflow, node.id),
        onPatchNode: handlePatchNode,
        onRunNode: (nodeId, mode) => void handleRunWorkflow(mode, nodeId),
        onDeleteNode: (nodeId) => void handleDeleteNode(nodeId),
        onOpenTable: (target) => setTableTargetNodeId(target.id),
        onOpenImage: (target) => setImageTargetNodeId(target.id),
        onOpenInspector: (nodeId) => {
          setSelectedNodeId(nodeId)
          setRightPanel('inspector')
        },
        onOpenOutputs: () => setOutputsOpen(true),
      },
    }))
  }, [
    workflow,
    resolvedLayout,
    selectedNodeId,
    projectId,
    wfUid,
    liveNodeStatuses,
    availableInputs,
    handlePatchNode,
    handleRunWorkflow,
    handleDeleteNode,
  ])

  const flowEdges = useMemo<Edge[]>(() => {
    if (!workflow) return []
    return workflow.edges.map((edge) => ({
      id: `${edge.source_node}.${edge.source_handle}->${edge.target_node}.${edge.target_handle}`,
      source: edge.source_node,
      sourceHandle: edge.source_handle,
      target: edge.target_node,
      targetHandle: edge.target_handle,
      animated: liveRunning,
    }))
  }, [workflow, liveRunning])

  const handleNodesChange = useCallback(
    (changes: NodeChange<DownstreamFlowNode>[]) => {
      if (!workflow) return
      const positionUpdates: Record<string, DownstreamNodePosition> = {}
      for (const change of changes) {
        if (change.type === 'position' && change.position) {
          positionUpdates[change.id] = change.position
        }
      }
      if (Object.keys(positionUpdates).length > 0) {
        setDragState((current) => ({
          revision: workflow.revision,
          positions: {
            ...(current?.revision === workflow.revision
              ? current.positions
              : {}),
            ...positionUpdates,
          },
        }))
      }
    },
    [workflow],
  )

  const handleNodeDragStop = useCallback(
    (_event: React.MouseEvent, draggedNode: DownstreamFlowNode) => {
      if (isLocked) return
      const nextLayout = {
        ...resolvedLayout,
        [draggedNode.id]: {
          x: Math.round(draggedNode.position.x),
          y: Math.round(draggedNode.position.y),
        },
      }
      void patchLayoutMutation
        .mutateAsync(nextLayout)
        .catch((error) => notifyConflictOrError(error, t('editor.saveFailed')))
    },
    [isLocked, resolvedLayout, patchLayoutMutation, notifyConflictOrError, t],
  )

  const selectedNode = useMemo(
    () => workflow?.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [workflow, selectedNodeId],
  )
  const tableTarget = useMemo(
    () => workflow?.nodes.find((n) => n.id === tableTargetNodeId) ?? null,
    [workflow, tableTargetNodeId],
  )
  const imageTarget = useMemo(
    () => workflow?.nodes.find((n) => n.id === imageTargetNodeId) ?? null,
    [workflow, imageTargetNodeId],
  )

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
        <PageTopbar breadcrumbs={breadcrumbs} />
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
        <PageTopbar
          breadcrumbs={breadcrumbs}
          actions={
            <div className='flex items-center gap-2'>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type='button'
                    size='sm'
                    variant='outline'
                    disabled={isLocked}
                  >
                    <PlusIcon />
                    {t('editor.addNode')}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align='end'>
                  {DOWNSTREAM_NODE_TYPES.map((nodeType) => (
                    <DropdownMenuItem
                      key={nodeType}
                      onClick={() => void handleAddNode(nodeType)}
                    >
                      {t(`nodeTypes.${nodeType}`)}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              <Button
                type='button'
                size='sm'
                variant='outline'
                disabled={isLocked}
                onClick={() => void handleAutoLayout()}
              >
                <LayoutGridIcon />
                {t('editor.autoLayout')}
              </Button>

              <Button
                type='button'
                size='sm'
                variant='outline'
                onClick={() => setEnvOpen(true)}
                className='gap-1.5'
              >
                <PackageIcon />
                <span>{t('editor.env')}</span>
                <Badge
                  variant='outline'
                  className={
                    workflow.env_synced
                      ? statusToneClasses.success.badge
                      : statusToneClasses.warning.badge
                  }
                >
                  {workflow.env_synced && (
                    <CheckCircle2Icon className='size-2.5' />
                  )}
                  {workflow.env_synced
                    ? t('envDialog.synced')
                    : t('envDialog.needsSync')}
                </Badge>
              </Button>

              <Button
                type='button'
                size='sm'
                variant='outline'
                onClick={() => setOutputsOpen(true)}
              >
                <FileOutputIcon />
                {t('editor.outputs')}
              </Button>

              <Button
                type='button'
                size='sm'
                variant='outline'
                onClick={() => setExportOpen(true)}
              >
                <DownloadIcon />
                {t('editor.export')}
              </Button>

              <Button
                type='button'
                size='sm'
                disabled={isLocked || executeMutation.isPending}
                onClick={() => void handleRunWorkflow('full')}
              >
                {isLocked || executeMutation.isPending ? (
                  <Loader2Icon className='animate-spin' />
                ) : (
                  <PlayIcon />
                )}
                {t('editor.runAll')}
              </Button>

              <Button
                type='button'
                size='sm'
                variant={rightPanel === 'inspector' ? 'secondary' : 'outline'}
                onClick={() =>
                  setRightPanel((curr) =>
                    curr === 'inspector' ? 'closed' : 'inspector',
                  )
                }
              >
                <Code2Icon />
                {t('editor.codeAndLogs')}
              </Button>

              <Button
                type='button'
                size='sm'
                variant={rightPanel === 'chat' ? 'secondary' : 'outline'}
                onClick={() =>
                  setRightPanel((curr) => (curr === 'chat' ? 'closed' : 'chat'))
                }
              >
                <BotIcon />
                {t('editor.aiAssistant')}
              </Button>
            </div>
          }
        />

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

        <div className='min-h-0 flex-1 bg-muted/15'>
          <ReadOnlyProvider value={isLocked}>
            <ReactFlowProvider>
              <ReactFlow
                nodes={flowNodes}
                edges={flowEdges}
                nodeTypes={nodeTypes}
                nodesDraggable={!isLocked}
                nodesConnectable={!isLocked}
                elementsSelectable
                onNodesChange={handleNodesChange}
                onNodeDragStop={handleNodeDragStop}
                onConnect={(conn) => void handleConnect(conn)}
                onEdgesDelete={(edges) => void handleEdgesDelete(edges)}
                onNodeClick={(_event, clickedNode) =>
                  setSelectedNodeId(clickedNode.id)
                }
                onPaneClick={() => setSelectedNodeId(null)}
                fitView
                fitViewOptions={{ padding: 0.2 }}
                proOptions={{ hideAttribution: true }}
              >
                <Background
                  variant={BackgroundVariant.Dots}
                  gap={16}
                  size={1}
                />
                <Controls />
              </ReactFlow>
            </ReactFlowProvider>
          </ReadOnlyProvider>
        </div>
      </div>

      {rightPanel === 'inspector' && (
        <div className='w-96 shrink-0 border-l bg-background lg:w-[28rem]'>
          <ReadOnlyProvider value={isLocked}>
            <DownstreamInspector
              projectId={projectId}
              wfUid={wfUid}
              node={selectedNode}
              revision={workflow.revision}
              onPatchNodeAction={handlePatchNode}
            />
          </ReadOnlyProvider>
        </div>
      )}

      {rightPanel === 'chat' && (
        <ChatSidebar
          projectId={projectId}
          downstreamWorkflowUid={wfUid}
          width={chatSidebarWidth}
          onResizeStartAction={handleChatResizeStart}
        />
      )}

      <DownstreamTableDrawer
        projectId={projectId}
        wfUid={wfUid}
        nodeId={tableTarget?.id ?? null}
        nodeLabel={tableTarget?.label}
        cacheKey={
          tableTarget
            ? buildArtifactCacheKey(workflow, tableTarget)
            : workflow.revision
        }
        freshness={tableTarget?.freshness ?? 'missing'}
        open={Boolean(tableTarget)}
        onOpenChangeAction={(open) => {
          if (!open) setTableTargetNodeId(null)
        }}
      />

      <DownstreamImageDialog
        projectId={projectId}
        wfUid={wfUid}
        nodeId={imageTarget?.id ?? null}
        nodeLabel={imageTarget?.label}
        outputPath={imageTarget?.output}
        cacheKey={
          imageTarget
            ? buildArtifactCacheKey(workflow, imageTarget)
            : workflow.revision
        }
        freshness={imageTarget?.freshness ?? 'missing'}
        open={Boolean(imageTarget)}
        onOpenChangeAction={(open) => {
          if (!open) setImageTargetNodeId(null)
        }}
      />

      <DownstreamEnvDialog
        key={`${workflow.revision}:${String(envOpen)}`}
        projectId={projectId}
        workflow={workflow}
        isLocked={isLocked}
        open={envOpen}
        onOpenChangeAction={setEnvOpen}
      />

      <DownstreamOutputsDrawer
        projectId={projectId}
        wfUid={wfUid}
        open={outputsOpen}
        onOpenChangeAction={setOutputsOpen}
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
