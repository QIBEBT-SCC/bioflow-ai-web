'use client'

import {
  ActivityIcon,
  AlertCircle,
  ExternalLink,
  Loader2,
  PlayIcon,
} from 'lucide-react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { useMemo } from 'react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { RunDurationDisplay } from '@/components/workflow/run-duration'
import { RunStatusBadge } from '@/components/workflow/run-status'
import { useProjectRuns, useRunWorkflow } from '@/hooks/use-project-workflow'
import { useSamples } from '@/hooks/use-sample'
import { ClientApiError } from '@/lib/api-client'
import {
  getWorkflowRunDisplayStatus,
  RUN_STATUS_APPEARANCE,
} from '@/lib/status'
import { ExecutionScope } from '@/types/workflow'
import type {
  NodeRunStatisticsV2,
  WorkflowRunSummaryV2,
} from '@/types/workflow-v2'

interface WorkflowRunInstancesProps {
  projectId: string
  workflowUid: string
  executionScope?: ExecutionScope
}

function formatDateTime(
  dateFormatter: Intl.DateTimeFormat,
  dateStr?: string | null,
) {
  if (!dateStr) return '-'
  try {
    return dateFormatter.format(new Date(dateStr))
  } catch {
    return '-'
  }
}

function calculateProgress(taskStats?: NodeRunStatisticsV2) {
  if (!taskStats || taskStats.total <= 0) return 0
  return Math.min(100, (taskStats.succeeded / taskStats.total) * 100)
}

export function WorkflowRunInstances({
  projectId,
  workflowUid,
  executionScope,
}: WorkflowRunInstancesProps) {
  const locale = useLocale()
  const t = useTranslations('Project.workflow.runs')
  const tStatus = useTranslations('Project.workflow.status')
  const tRunStatus = useTranslations('workflowMonitor.status')
  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }),
    [locale],
  )
  const runWorkflowMutation = useRunWorkflow()
  const isProjectLevel = executionScope === ExecutionScope.PROJECT_LEVEL

  const {
    data: samples,
    isLoading: samplesLoading,
    isError: samplesError,
    refetch: refetchSamples,
  } = useSamples(projectId, 0, 100)

  // 有运行中的实例时自动轮询
  const {
    data: allRuns,
    isLoading: runsLoading,
    isError: runsError,
    refetch: refetchRuns,
  } = useProjectRuns(projectId, 0, 100, 5000, workflowUid)

  const isLoading = samplesLoading || runsLoading

  // 按此工作流过滤运行实例，并以 sample_uid 为 key
  const runMap = (allRuns ?? []).reduce<
    Map<string | null, WorkflowRunSummaryV2>
  >((acc, r) => {
    if (r.workflow_uid === workflowUid) acc.set(r.sample_uid, r)
    return acc
  }, new Map())

  // 项目级：筛选 sample_uid 为 null 的运行实例
  const projectRuns = isProjectLevel
    ? (allRuns ?? []).filter(
        (r) => r.workflow_uid === workflowUid && r.sample_uid === null,
      )
    : []

  const handleRerun = async (sampleUid?: string) => {
    try {
      await runWorkflowMutation.mutateAsync({
        projectId,
        workflowUid,
        data: sampleUid ? { sample_uids: [sampleUid] } : {},
      })
      toast.success(t('rerunSubmitted'))
    } catch (error) {
      if (error instanceof ClientApiError && error.status === 409) {
        toast.error(t(isProjectLevel ? 'projectRunning' : 'sampleRunning'))
      } else {
        toast.error(t('runFailed'))
      }
    }
  }

  if (isLoading) {
    return (
      <div className='p-4'>
        <div className='space-y-2 rounded-md border bg-background p-3'>
          {['sk-0', 'sk-1', 'sk-2'].map((key) => (
            <Skeleton key={key} className='h-10 w-full' />
          ))}
        </div>
      </div>
    )
  }

  if (runsError || samplesError) {
    return (
      <div className='p-4'>
        <div className='flex items-center justify-between gap-3 rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive'>
          <div className='flex items-center gap-2'>
            <AlertCircle className='size-4 shrink-0' />
            <span>{t('loadFailed')}</span>
          </div>
          <Button
            variant='outline'
            size='sm'
            onClick={() => {
              void refetchRuns()
              void refetchSamples()
            }}
          >
            {t('retry')}
          </Button>
        </div>
      </div>
    )
  }

  // 项目级工作流视图
  if (isProjectLevel) {
    if (projectRuns.length === 0) {
      return (
        <div className='p-4'>
          <div className='rounded-md border border-dashed bg-background px-4 py-8 text-center text-sm text-muted-foreground'>
            {t('projectNotRun')}
          </div>
        </div>
      )
    }

    return (
      <div className='p-4'>
        <div className='overflow-hidden rounded-md border bg-background'>
          <div className='flex items-center gap-2 border-b bg-muted/40 px-4 py-3'>
            <ActivityIcon className='size-4 text-muted-foreground' />
            <div className='text-sm font-medium'>{t('projectRuns')}</div>
            <Badge variant='secondary' className='ml-auto'>
              {projectRuns.length}
            </Badge>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className='w-[220px]'>{t('viewDetails')}</TableHead>
                <TableHead className='w-[160px]'>{t('status')}</TableHead>
                <TableHead className='w-[220px] pr-8'>
                  {t('progress')}
                </TableHead>
                <TableHead className='w-[140px] px-4'>
                  {t('startTime')}
                </TableHead>
                <TableHead className='w-[150px] px-4'>
                  {t('duration')}
                </TableHead>
                <TableHead className='w-[100px] text-right'>
                  {t('actions')}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {projectRuns.map((run) => {
                const displayStatus = getWorkflowRunDisplayStatus(run)
                const taskStats = run.node_statistics
                const progress = calculateProgress(taskStats)
                const isRunning =
                  runWorkflowMutation.isPending &&
                  !runWorkflowMutation.variables?.data.sample_uids

                return (
                  <TableRow key={run.uid}>
                    <TableCell>
                      <Link
                        href={`/project/${projectId}/${run.uid}`}
                        className='inline-flex items-center gap-1 text-sm font-medium hover:underline'
                      >
                        <ExternalLink className='size-3' />
                        {t('viewDetails')}
                      </Link>
                    </TableCell>

                    <TableCell>
                      <RunStatusBadge
                        status={displayStatus}
                        label={tRunStatus(
                          RUN_STATUS_APPEARANCE[displayStatus].labelKey,
                        )}
                      />
                    </TableCell>

                    <TableCell className='pr-8'>
                      {taskStats ? (
                        <div className='space-y-1.5'>
                          <div className='flex items-center justify-between text-xs text-muted-foreground'>
                            <span>
                              {taskStats.succeeded}/{taskStats.total}
                            </span>
                            <span>{progress.toFixed(0)}%</span>
                          </div>
                          <Progress value={progress} className='h-1.5' />
                        </div>
                      ) : (
                        <span className='text-sm text-muted-foreground'>-</span>
                      )}
                    </TableCell>

                    <TableCell className='px-4 text-sm text-muted-foreground'>
                      {formatDateTime(dateFormatter, run.start_time)}
                    </TableCell>

                    <TableCell className='px-4 text-sm text-muted-foreground'>
                      <RunDurationDisplay run={run} />
                    </TableCell>

                    <TableCell className='text-right'>
                      <div className='flex items-center justify-end'>
                        {!run.settled && !isRunning ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className='inline-flex'>
                                <Button
                                  variant='ghost'
                                  size='sm'
                                  className='h-7 text-xs'
                                  disabled
                                >
                                  <PlayIcon className='size-3' />
                                  {t('rerun')}
                                </Button>
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>
                              {t('waitingActiveTasks')}
                            </TooltipContent>
                          </Tooltip>
                        ) : (
                          <Button
                            variant='ghost'
                            size='sm'
                            className='h-7 text-xs'
                            onClick={() => handleRerun()}
                            disabled={isRunning}
                          >
                            {isRunning ? (
                              <Loader2 className='size-3 animate-spin' />
                            ) : (
                              <>
                                <PlayIcon className='size-3' />
                                {t('rerun')}
                              </>
                            )}
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      </div>
    )
  }

  // 样本级工作流视图
  if (!samples || samples.length === 0) {
    return (
      <div className='p-4'>
        <div className='rounded-md border border-dashed bg-background px-4 py-8 text-center text-sm text-muted-foreground'>
          {t('noSamples')}
        </div>
      </div>
    )
  }

  return (
    <div className='p-4'>
      <div className='overflow-hidden rounded-md border bg-background'>
        <div className='flex items-center gap-2 border-b bg-muted/40 px-4 py-3'>
          <ActivityIcon className='size-4 text-muted-foreground' />
          <div className='text-sm font-medium'>{t('sampleRuns')}</div>
          <Badge variant='secondary' className='ml-auto'>
            {samples.length}
          </Badge>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className='w-[220px]'>{t('sampleName')}</TableHead>
              <TableHead className='w-[160px]'>{t('status')}</TableHead>
              <TableHead className='w-[220px] pr-8'>{t('progress')}</TableHead>
              <TableHead className='w-[140px] px-4'>{t('startTime')}</TableHead>
              <TableHead className='w-[150px] px-4'>{t('duration')}</TableHead>
              <TableHead className='w-[100px] text-right'>
                {t('actions')}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {samples.map((sample) => {
              const run = runMap.get(sample.uid)
              const displayStatus = run
                ? getWorkflowRunDisplayStatus(run)
                : null
              const taskStats = run?.node_statistics
              const progress = calculateProgress(taskStats)
              const isRunning =
                runWorkflowMutation.isPending &&
                runWorkflowMutation.variables?.data.sample_uids?.includes(
                  sample.uid,
                )

              return (
                <TableRow key={sample.uid}>
                  <TableCell>
                    {run ? (
                      <Link
                        href={`/project/${projectId}/${run.uid}`}
                        className='inline-flex items-center gap-1 text-sm font-medium hover:underline'
                      >
                        {sample.sample_name}
                        <ExternalLink className='size-3' />
                      </Link>
                    ) : (
                      <span className='text-sm font-medium'>
                        {sample.sample_name}
                      </span>
                    )}
                  </TableCell>

                  <TableCell>
                    {displayStatus ? (
                      <RunStatusBadge
                        status={displayStatus}
                        label={tRunStatus(
                          RUN_STATUS_APPEARANCE[displayStatus].labelKey,
                        )}
                      />
                    ) : (
                      <span className='text-xs text-muted-foreground'>
                        {tStatus('notRun')}
                      </span>
                    )}
                  </TableCell>

                  <TableCell className='pr-8'>
                    {taskStats ? (
                      <div className='space-y-1.5'>
                        <div className='flex items-center justify-between text-xs text-muted-foreground'>
                          <span>
                            {taskStats.succeeded}/{taskStats.total}
                          </span>
                          <span>{progress.toFixed(0)}%</span>
                        </div>
                        <Progress value={progress} className='h-1.5' />
                      </div>
                    ) : (
                      <span className='text-sm text-muted-foreground'>-</span>
                    )}
                  </TableCell>

                  <TableCell className='px-4 text-sm text-muted-foreground'>
                    {formatDateTime(dateFormatter, run?.start_time)}
                  </TableCell>

                  <TableCell className='px-4 text-sm text-muted-foreground'>
                    {run ? <RunDurationDisplay run={run} /> : '-'}
                  </TableCell>

                  <TableCell className='text-right'>
                    <div className='flex items-center justify-end'>
                      {run && !run.settled && !isRunning ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className='inline-flex'>
                              <Button
                                variant='ghost'
                                size='sm'
                                className='h-7 text-xs'
                                disabled
                              >
                                <PlayIcon className='size-3' />
                                {t('rerun')}
                              </Button>
                            </span>
                          </TooltipTrigger>
                          <TooltipContent>
                            {t('waitingActiveTasks')}
                          </TooltipContent>
                        </Tooltip>
                      ) : (
                        <Button
                          variant='ghost'
                          size='sm'
                          className='h-7 text-xs'
                          onClick={() => handleRerun(sample.uid)}
                          disabled={isRunning}
                        >
                          {isRunning ? (
                            <Loader2 className='size-3 animate-spin' />
                          ) : (
                            <>
                              <PlayIcon className='size-3' />
                              {run ? t('rerun') : t('run')}
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
