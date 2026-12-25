import { useTranslations } from 'next-intl'
import { memo } from 'react'
import { ChatSidebarToggle } from '@/components/chat/chat-sidebar-toggle'
import { PageTopbar } from '@/components/layout/page-shell'
import { CancelRunButton } from '@/components/workflow/cancel-run-button'
import { getWorkflowRunDisplayStatus } from '@/lib/status'
import { withSubgraphCrumbs } from '@/lib/subgraph-crumbs'
import type { WorkflowRunV2 } from '@/types/workflow-v2'

interface RunPageHeaderProps {
  projectId: string
  runUid: string
  projectName?: string
  run?: WorkflowRunV2 | null
  subgraphLabels: string[]
  onNavigateSubgraph: (depth: number) => void
}

export const RunPageHeader = memo(function RunPageHeader({
  projectId,
  runUid,
  projectName,
  run,
  subgraphLabels,
  onNavigateSubgraph,
}: RunPageHeaderProps) {
  const t = useTranslations('Project.detail.breadcrumb')
  const canCancel = Boolean(run && !run.settled && !run.parent_run_uid)
  const isCancelling = run
    ? getWorkflowRunDisplayStatus(run) === 'cancelling'
    : false

  return (
    <PageTopbar
      breadcrumbs={withSubgraphCrumbs(
        [
          { label: t('projects'), href: '/project' },
          { label: projectName ?? projectId, href: `/project/${projectId}` },
          ...(run?.parent_run_uid
            ? [
                {
                  label: run.parent_run_name ?? run.parent_run_uid,
                  href: `/project/${projectId}/${run.parent_run_uid}`,
                },
                { label: run.parent_node_name ?? 'ForEach' },
              ]
            : []),
          { label: run?.item_name ?? run?.name ?? runUid },
        ],
        subgraphLabels,
        onNavigateSubgraph,
      )}
      actions={
        <>
          {canCancel && run && (
            <CancelRunButton
              runUid={run.uid}
              runName={run.item_name ?? run.name}
              isCancelling={isCancelling}
              variant='outline'
              size='sm'
            />
          )}
          <ChatSidebarToggle />
        </>
      }
    />
  )
})
