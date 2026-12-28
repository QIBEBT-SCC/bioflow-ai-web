'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { cn } from 'cn'
import {
  ChevronDown,
  ChevronRight,
  DownloadIcon,
  Loader2,
  PencilIcon,
  PlayIcon,
  Share2Icon,
  SparklesIcon,
  Trash2Icon,
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'
import { shareWorkflow } from '@/app/actions/project-workflow'
import { WorkflowRunInstances } from '@/components/project-workflow/workflow-run-instances'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { CancelWorkflowRunsButton } from '@/components/workflow/cancel-run-button'
import {
  useDownloadWorkflowPackage,
  useProjectWorkflows,
  useRemoveWorkflowFromProject,
  useToggleProjectWorkflowEnabled,
} from '@/hooks/use-project-workflow'
import { useWorkflow } from '@/hooks/use-workflow'
import { invalidateAndBroadcast } from '@/lib/cache-sync'
import { workflowQueryKeys } from '@/lib/query-keys'
import { ExecutionScope } from '@/types/workflow'
import { ExportProjectWorkflowsDialog } from './export-project-workflows-dialog'
import { ImportWorkflowDialog } from './import-workflow-dialog'
import { ResetWorkflowRunsDialog } from './reset-workflow-runs-dialog'
import { RunWorkflowDialog } from './run-workflow-dialog'

interface ProjectWorkflowListProps {
  projectId: string
}

export function ProjectWorkflowList({ projectId }: ProjectWorkflowListProps) {
  const t = useTranslations('Project.workflow')
  const router = useRouter()
  const [sharing, setSharing] = useState('')
  const [removingWorkflow, setRemovingWorkflow] = useState<string | null>(null)
  const [runningWorkflow, setRunningWorkflow] = useState<{
    uid: string
    name: string
    executionScope: ExecutionScope
  } | null>(null)
  const [expandedWorkflows, setExpandedWorkflows] = useState<Set<string>>(
    new Set(),
  )

  const { data: workflows, isLoading } = useProjectWorkflows(
    projectId,
    0,
    100,
    (query) =>
      query.state.data?.some((wf) => (wf.active_run_count ?? 0) > 0)
        ? 5000
        : false,
  )
  const removeWorkflowMutation = useRemoveWorkflowFromProject()
  const downloadMutation = useDownloadWorkflowPackage()
  const toggleEnabledMutation = useToggleProjectWorkflowEnabled()

  const toggleExpand = (workflowUid: string) => {
    setExpandedWorkflows((prev) => {
      const next = new Set(prev)
      if (next.has(workflowUid)) {
        next.delete(workflowUid)
      } else {
        next.add(workflowUid)
      }
      return next
    })
  }

  const handleRemove = async (workflowUid: string) => {
    try {
      await removeWorkflowMutation.mutateAsync({ projectId, workflowUid })
      toast.success(t('removeSuccess'))
      setRemovingWorkflow(null)
    } catch {
      toast.error(t('removeFailed'))
    }
  }

  if (isLoading) {
    return (
      <Card>
        <CardContent aria-busy='true'>
          <span className='sr-only'>{t('title')}</span>
          <Skeleton className='h-32' />
        </CardContent>
      </Card>
    )
  }

  return (
    <>
      <Card className='overflow-hidden'>
        <WorkflowListHeader projectId={projectId} />
        <CardContent className='p-4 sm:p-5'>
          {!workflows || workflows.length === 0 ? (
            <Empty className='border border-dashed py-12'>
              <EmptyHeader>
                <EmptyMedia variant='icon'>
                  <SparklesIcon className='size-5' />
                </EmptyMedia>
                <EmptyTitle>{t('emptyTitle')}</EmptyTitle>
                <EmptyDescription>{t('emptyDescription')}</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <ImportWorkflowDialog projectId={projectId} />
              </EmptyContent>
            </Empty>
          ) : (
            <TooltipProvider>
              <div className='space-y-3'>
                {workflows.map((workflow) => {
                  const isExpanded = expandedWorkflows.has(
                    workflow.workflow_uid,
                  )
                  const isProjectLevel =
                    workflow.execution_scope === ExecutionScope.PROJECT_LEVEL
                  const isDownloading =
                    downloadMutation.isPending &&
                    downloadMutation.variables?.workflowUid ===
                      workflow.workflow_uid
                  const isTogglingEnabled =
                    toggleEnabledMutation.isPending &&
                    toggleEnabledMutation.variables?.workflowUid ===
                      workflow.workflow_uid
                  const activeCount = workflow.active_run_count ?? 0
                  const cancellingCount = workflow.cancelling_run_count ?? 0
                  const hasActiveRuns = activeCount > 0
                  const allCancelling =
                    hasActiveRuns && cancellingCount >= activeCount

                  return (
                    <div
                      key={workflow.workflow_uid}
                      className={cn(
                        'overflow-hidden rounded-lg border bg-background shadow-xs transition-colors',
                        !workflow.enabled && 'bg-muted/15',
                        isExpanded ? 'border-primary/30' : 'hover:bg-muted/20',
                      )}
                    >
                      <div className='flex flex-col gap-4 p-4 md:flex-row md:items-center'>
                        <WorkflowSummary
                          name={workflow.workflow_name}
                          enabled={workflow.enabled}
                          isExpanded={isExpanded}
                          isProjectLevel={isProjectLevel}
                          onToggle={() => toggleExpand(workflow.workflow_uid)}
                        />
                        <div className='flex shrink-0 items-center gap-2 self-end md:self-center'>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <div className='flex items-center px-1'>
                                <Switch
                                  checked={workflow.enabled}
                                  disabled={isTogglingEnabled}
                                  aria-label={
                                    workflow.enabled
                                      ? t('disableWorkflow')
                                      : t('enableWorkflow')
                                  }
                                  onCheckedChange={(checked) =>
                                    toggleEnabledMutation.mutate({
                                      projectId,
                                      workflowUid: workflow.workflow_uid,
                                      revision: workflow.revision,
                                      enabled: checked,
                                    })
                                  }
                                />
                              </div>
                            </TooltipTrigger>
                            <TooltipContent>
                              {workflow.enabled
                                ? t('disableWorkflow')
                                : t('enableWorkflow')}
                            </TooltipContent>
                          </Tooltip>
                          <Button
                            size='icon'
                            variant='outline'
                            title={t('share')}
                            aria-label={t('share')}
                            onClick={() => setSharing(workflow.workflow_uid)}
                          >
                            <Share2Icon />
                          </Button>
                          {hasActiveRuns ? (
                            <CancelWorkflowRunsButton
                              projectId={projectId}
                              workflowUid={workflow.workflow_uid}
                              workflowName={workflow.workflow_name}
                              activeCount={activeCount}
                              isCancelling={allCancelling}
                              isProjectLevel={isProjectLevel}
                            />
                          ) : (
                            <Button
                              size='sm'
                              onClick={() =>
                                setRunningWorkflow({
                                  uid: workflow.workflow_uid,
                                  name: workflow.workflow_name,
                                  executionScope:
                                    workflow.execution_scope ??
                                    ExecutionScope.SAMPLE_LEVEL,
                                })
                              }
                              disabled={!workflow.enabled}
                            >
                              <PlayIcon className='size-4' />
                              {t('run')}
                            </Button>
                          )}
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant='outline'
                                size='icon'
                                aria-label={t('editWorkflow')}
                                className='text-muted-foreground hover:text-primary'
                                onClick={() =>
                                  router.push(
                                    `/editor?workflowUid=${workflow.workflow_uid}&projectId=${projectId}`,
                                  )
                                }
                              >
                                <PencilIcon className='size-4' />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>{t('editWorkflow')}</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant='outline'
                                size='icon'
                                aria-label={t('downloadResults')}
                                className='text-muted-foreground hover:text-primary'
                                onClick={() =>
                                  downloadMutation.mutate({
                                    projectId,
                                    workflowUid: workflow.workflow_uid,
                                  })
                                }
                                disabled={isDownloading}
                              >
                                {isDownloading ? (
                                  <Loader2 className='size-4 animate-spin' />
                                ) : (
                                  <DownloadIcon className='size-4' />
                                )}
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                              {t('downloadResults')}
                            </TooltipContent>
                          </Tooltip>
                          <ResetWorkflowRunsDialog
                            projectId={projectId}
                            workflowUid={workflow.workflow_uid}
                            workflowName={workflow.workflow_name}
                          />
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant='outline'
                                size='icon'
                                aria-label={t('removeWorkflow')}
                                className='text-muted-foreground hover:border-destructive/30 hover:text-destructive'
                                onClick={() =>
                                  setRemovingWorkflow(workflow.workflow_uid)
                                }
                              >
                                <Trash2Icon className='size-4' />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                              {t('removeWorkflow')}
                            </TooltipContent>
                          </Tooltip>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className='border-t bg-muted/30'>
                          <WorkflowRunInstances
                            projectId={projectId}
                            workflowUid={workflow.workflow_uid}
                            executionScope={workflow.execution_scope}
                          />
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </TooltipProvider>
          )}
        </CardContent>
      </Card>

      {sharing && (
        <ShareDialog
          uid={sharing}
          projectId={projectId}
          close={() => setSharing('')}
        />
      )}
      {runningWorkflow && (
        <RunWorkflowDialog
          projectId={projectId}
          workflowUid={runningWorkflow.uid}
          workflowName={runningWorkflow.name}
          executionScope={runningWorkflow.executionScope}
          open={!!runningWorkflow}
          onOpenChange={(open) => !open && setRunningWorkflow(null)}
        />
      )}

      {/* 移除确认对话框 */}
      <AlertDialog
        open={!!removingWorkflow}
        onOpenChange={(open) => !open && setRemovingWorkflow(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('removeDialogTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('removeDialogDescription')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => removingWorkflow && handleRemove(removingWorkflow)}
              className='bg-destructive text-destructive-foreground hover:bg-destructive/90'
            >
              {removeWorkflowMutation.isPending
                ? t('removing')
                : t('confirmRemove')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function WorkflowListHeader({ projectId }: ProjectWorkflowListProps) {
  const t = useTranslations('Project.workflow')
  const router = useRouter()
  return (
    <CardHeader className='border-b bg-muted/20'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div>
          <CardTitle>{t('title')}</CardTitle>
          <CardDescription className='mt-1'>{t('description')}</CardDescription>
        </div>
        <div className='flex flex-wrap gap-2'>
          <Button
            variant='outline'
            onClick={() => router.push(`/editor?projectId=${projectId}`)}
          >
            {t('create')}
          </Button>
          <ExportProjectWorkflowsDialog projectId={projectId} />
          <ImportWorkflowDialog projectId={projectId} />
        </div>
      </div>
    </CardHeader>
  )
}

function WorkflowSummary({
  name,
  enabled,
  isExpanded,
  isProjectLevel,
  onToggle,
}: {
  name: string
  enabled: boolean
  isExpanded: boolean
  isProjectLevel: boolean
  onToggle: () => void
}) {
  const t = useTranslations('Project.workflow')
  return (
    <button
      type='button'
      onClick={onToggle}
      aria-expanded={isExpanded}
      className='group flex min-w-0 flex-1 flex-col gap-3 text-left sm:flex-row sm:items-start'
    >
      {isExpanded ? (
        <ChevronDown className='size-5' />
      ) : (
        <ChevronRight className='size-5' />
      )}
      <span className='min-w-0 flex-1 space-y-2 pt-0.5'>
        <span className='flex flex-wrap items-center gap-2'>
          <span className='truncate text-base font-semibold leading-6'>
            {name}
          </span>
          {enabled ? (
            <Badge
              variant='outline'
              className='border-success/30 bg-success/10 text-success'
            >
              {t('enabled')}
            </Badge>
          ) : (
            <Badge
              variant='outline'
              className='border-muted bg-muted/50 text-muted-foreground'
            >
              {t('disabled')}
            </Badge>
          )}
          <Badge
            variant='outline'
            className={cn(
              isProjectLevel
                ? 'border-info/30 bg-info/10 text-info'
                : 'border-primary/30 bg-primary/5 text-primary',
            )}
          >
            {isProjectLevel ? t('projectLevel') : t('sampleLevel')}
          </Badge>
        </span>
      </span>
    </button>
  )
}

function ShareDialog({
  uid,
  projectId,
  close,
}: {
  uid: string
  projectId: string
  close: () => void
}) {
  const t = useTranslations('Project.workflow')
  const client = useQueryClient()
  const { data, error } = useWorkflow(uid, projectId)
  const [reviewed, setReviewed] = useState<number>()
  const publish = useMutation({
    mutationFn: (revision: number) => shareWorkflow(projectId, uid, revision),
    onSuccess: () => {
      void invalidateAndBroadcast(client, [workflowQueryKeys.all])
      toast.success(t('shared'))
      close()
    },
    onError: (e) => toast.error(e.message),
  })
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !publish.isPending) close()
      }}
    >
      <AlertDialogContent className='sm:max-w-2xl'>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t('share')} · {data?.name}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {error?.message ?? t('review')}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {data && (
          <>
            <pre className='max-h-[44vh] overflow-auto rounded-md bg-muted p-3 text-xs'>
              {JSON.stringify(
                {
                  name: data.name,
                  description: data.description,
                  execution_scope: data.execution_scope,
                  workflow: data.workflow,
                },
                null,
                2,
              )}
            </pre>
            <label className='flex items-center gap-2 text-sm'>
              <input
                type='checkbox'
                checked={!!reviewed && reviewed === data.revision}
                onChange={(e) =>
                  setReviewed(e.target.checked ? data.revision : undefined)
                }
              />
              {t('checked')}
            </label>
          </>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={publish.isPending}>
            {t('cancel')}
          </AlertDialogCancel>
          <Button
            disabled={
              !reviewed || reviewed !== data?.revision || publish.isPending
            }
            onClick={() => reviewed && publish.mutate(reviewed)}
          >
            {t('share')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
