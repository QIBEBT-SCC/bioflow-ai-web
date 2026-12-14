'use client'

import {
  Background,
  BackgroundVariant,
  Controls,
  ReactFlow,
  ReactFlowProvider,
} from '@xyflow/react'
import { useTranslations } from 'next-intl'
import { PageTopbar } from '@/components/layout/page-shell'
import { nodeTypes } from '@/components/node-editor/node-registry'
import { ReadOnlyProvider } from '@/components/node-editor/read-only-context'
import { SubgraphNavigation } from '@/components/node-editor/subgraph-context'
import { Progress } from '@/components/ui/progress'
import { SidebarInset } from '@/components/ui/sidebar'
import { CancelRunButton } from '@/components/workflow/cancel-run-button'
import { RunDurationDisplay } from '@/components/workflow/run-duration'
import { RunStatusBadge } from '@/components/workflow/run-status'
import { StatusEdge } from '@/components/workflow/status-edge'
import { useRun } from '@/hooks/use-run'
import { useRunFlow } from '@/hooks/use-run-flow'
import { useSubgraphRun } from '@/hooks/use-subgraph-run'
import {
  getWorkflowRunDisplayStatus,
  RUN_STATUS_APPEARANCE,
} from '@/lib/status'
import { withSubgraphCrumbs } from '@/lib/subgraph-crumbs'

const edgeTypes = { default: StatusEdge }

function RunFlowContent({ uid }: { uid: string }) {
  const t = useTranslations('workflowMonitor')
  const { data: run } = useRun(uid, 5000)
  const { visibleRun, labels, enter, navigate } = useSubgraphRun(run)
  const { flowNodes, edges, handleNodesChange } = useRunFlow(visibleRun)

  const displayStatus = run ? getWorkflowRunDisplayStatus(run) : null
  const taskStats = run?.node_statistics
  const progress =
    taskStats && taskStats.total > 0
      ? (taskStats.succeeded / taskStats.total) * 100
      : 0

  return (
    <SidebarInset className='flex h-screen flex-col overflow-hidden'>
      <PageTopbar
        breadcrumbs={withSubgraphCrumbs(
          [
            { label: t('title'), href: '/workflow' },
            ...(run?.parent_run_uid
              ? [
                  {
                    label: run.parent_run_name ?? run.parent_run_uid,
                    href: `/workflow/${run.parent_run_uid}`,
                  },
                  { label: run.parent_node_name ?? 'ForEach' },
                ]
              : []),
            { label: run?.item_name ?? run?.name ?? uid },
          ],
          labels,
          navigate,
        )}
        actions={
          <>
            {displayStatus && (
              <div className='flex items-center gap-2'>
                <RunStatusBadge
                  status={displayStatus}
                  label={t(
                    `status.${RUN_STATUS_APPEARANCE[displayStatus].labelKey}`,
                  )}
                />
                {displayStatus === 'failing' && (
                  <span className='hidden text-xs text-muted-foreground lg:inline'>
                    {t('table.unsettled')}
                  </span>
                )}
              </div>
            )}
            {run && (
              <RunDurationDisplay
                run={run}
                variant='inline'
                className='hidden md:inline-flex'
              />
            )}
            {taskStats && (
              <div className='hidden items-center gap-2 text-sm text-muted-foreground sm:flex'>
                <span className='tabular-nums'>
                  {taskStats.succeeded}/{taskStats.total}
                </span>
                <Progress value={progress} className='h-1.5 w-24' />
              </div>
            )}
            {run && !run.settled && !run.parent_run_uid && (
              <CancelRunButton
                runUid={run.uid}
                runName={run.item_name ?? run.name}
                isCancelling={displayStatus === 'cancelling'}
                variant='outline'
                size='sm'
              />
            )}
          </>
        }
      />

      <div className='min-h-0 w-full flex-1'>
        <ReadOnlyProvider value={true}>
          <SubgraphNavigation value={enter}>
            <ReactFlow
              key={visibleRun?.uid}
              nodes={flowNodes}
              edges={edges}
              onNodesChange={handleNodesChange}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              nodesConnectable={false}
              minZoom={0.05}
              fitView
              className='bg-gray-50'
            >
              <Background
                variant={BackgroundVariant.Dots}
                className='bg-gray-100!'
              />
              <Controls />
            </ReactFlow>
          </SubgraphNavigation>
        </ReadOnlyProvider>
      </div>
    </SidebarInset>
  )
}

export function WorkflowRunFlow({ uid }: { uid: string }) {
  return (
    <ReactFlowProvider>
      <RunFlowContent uid={uid} />
    </ReactFlowProvider>
  )
}
