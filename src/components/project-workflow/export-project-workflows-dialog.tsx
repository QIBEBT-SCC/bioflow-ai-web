'use client'

import { useMutation, useQuery } from '@tanstack/react-query'
import { cn } from 'cn'
import {
  DownloadIcon,
  Loader2,
  PackageOpenIcon,
  RefreshCwIcon,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  exportWorkflowPackage,
  inspectWorkflowExport,
  listExportWorkflows,
} from '@/app/actions/workflow-package'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { attachmentFilename, downloadBlob } from '@/lib/download'
import { projectQueryKeys } from '@/lib/query-keys'
import type {
  ExportMode,
  ExportReview,
  ExportSelection,
} from '@/types/workflow-package'
import { PackageWarnings } from './workflow-package-notices'

const formats: ExportMode[] = ['portable', 'standalone']

export function ExportProjectWorkflowsDialog({
  projectId,
}: {
  projectId: string
}) {
  const t = useTranslations('WorkflowPackage')
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant='outline'>
          <PackageOpenIcon />
          {t('export')}
        </Button>
      </DialogTrigger>
      <DialogContent className='flex max-h-[88dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl'>
        <DialogHeader className='shrink-0 border-b px-6 py-4'>
          <DialogTitle>{t('exportTitle')}</DialogTitle>
          <DialogDescription>{t('exportHint')}</DialogDescription>
        </DialogHeader>
        <ExportForm projectId={projectId} />
      </DialogContent>
    </Dialog>
  )
}

function useExportReview(
  projectId: string,
  manual: Set<string> | null,
  upstream: boolean,
) {
  const key = projectQueryKeys.workflowsAll(projectId)
  const list = useQuery({
    queryKey: [...key, 'export-list'],
    queryFn: () => listExportWorkflows(projectId),
    gcTime: 0,
    refetchOnWindowFocus: false,
  })
  const workflows = list.data ?? []
  const selected = workflows.filter(
    (w) => manual?.has(w.workflow_uid) ?? w.enabled,
  )
  const selection: ExportSelection = {
    selection: manual ? 'selected' : 'enabled',
    workflows: selected.map((w) => ({
      uid: w.workflow_uid,
      revision: w.revision,
    })),
    include_upstream: upstream,
  }
  const review = useQuery({
    queryKey: [...key, 'export-review', list.dataUpdatedAt, selection],
    queryFn: ({ signal }) =>
      inspectWorkflowExport(projectId, selection, signal),
    enabled: selected.length > 0,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  })
  return { list, workflows, selected, selection, review }
}

function ExportForm({ projectId }: { projectId: string }) {
  const t = useTranslations('WorkflowPackage')
  const tw = useTranslations('Project.workflow')
  const [manual, setManual] = useState<Set<string> | null>(null)
  const [upstream, setUpstream] = useState(true)
  const [modes, setModes] = useState({ portable: true, standalone: false })
  const { list, workflows, selected, selection, review } = useExportReview(
    projectId,
    manual,
    upstream,
  )
  const download = useMutation({
    mutationFn: async (hash: string) => {
      async function downloadFormat(mode: ExportMode) {
        const response = await exportWorkflowPackage(
          projectId,
          selection,
          hash,
          mode,
        )
        const filename = attachmentFilename(
          response.headers.get('content-disposition'),
          mode === 'portable'
            ? 'workflows.bflow.zip'
            : 'workflows.standalone.zip',
        )
        downloadBlob(await response.blob(), filename)
      }
      if (modes.portable) await downloadFormat('portable')
      if (modes.standalone) await downloadFormat('standalone')
    },
    onError: (error) =>
      toast.error(t('downloadFailed', { message: error.message })),
    onSuccess: () =>
      toast.success(
        t(
          modes.portable && modes.standalone
            ? 'twoDownloads'
            : 'downloadStarted',
        ),
      ),
  })
  const error = list.error ?? review.error
  const ready = !error && !list.isFetching && !review.isFetching && review.data

  return (
    <div className='flex min-h-0 flex-1 flex-col overflow-hidden'>
      <div className='min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5'>
        <div className='grid gap-4 sm:grid-cols-2'>
          <section className='flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card shadow-xs'>
            <div className='flex items-center justify-between gap-2 border-b bg-muted/20 px-3.5 py-2.5'>
              <h3 className='text-sm font-medium tabular-nums'>
                {t('selection', {
                  count: selected.length,
                  total: workflows.length,
                })}
              </h3>
              <Button
                variant='ghost'
                size='xs'
                disabled={download.isPending || !workflows.length}
                onClick={() => setManual(selected.length ? new Set() : null)}
              >
                {t(selected.length ? 'clear' : 'enabledOnly')}
              </Button>
            </div>

            <ScrollArea className='h-52'>
              <div className='space-y-0.5 p-2'>
                {list.isLoading ? (
                  <div className='space-y-2 p-2'>
                    <Skeleton className='h-8 w-full' />
                    <Skeleton className='h-8 w-full' />
                    <Skeleton className='h-8 w-3/4' />
                  </div>
                ) : !workflows.length ? (
                  <p className='p-3 text-sm text-muted-foreground'>
                    {tw('emptyTitle')}
                  </p>
                ) : (
                  workflows.map((w) => (
                    <Label
                      key={w.workflow_uid}
                      className='cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 transition-colors hover:bg-muted/50'
                    >
                      <Checkbox
                        checked={manual?.has(w.workflow_uid) ?? w.enabled}
                        disabled={download.isPending}
                        onCheckedChange={(checked) => {
                          const next = new Set(
                            selected.map((item) => item.workflow_uid),
                          )
                          if (checked) next.add(w.workflow_uid)
                          else next.delete(w.workflow_uid)
                          setManual(next)
                        }}
                      />
                      <span
                        className='min-w-0 flex-1 truncate text-sm font-normal'
                        title={w.workflow_name}
                      >
                        {w.workflow_name}
                      </span>
                      {!w.enabled && (
                        <Badge
                          variant='secondary'
                          className='shrink-0 text-[11px]'
                        >
                          {tw('disabled')}
                        </Badge>
                      )}
                    </Label>
                  ))
                )}
              </div>
            </ScrollArea>

            <div className='border-t bg-muted/20 px-3.5 py-2.5'>
              <Label className='cursor-pointer gap-2.5 text-xs font-normal text-muted-foreground'>
                <Switch
                  checked={upstream}
                  onCheckedChange={setUpstream}
                  disabled={download.isPending}
                />
                <span>{t('upstream')}</span>
              </Label>
            </div>
          </section>

          <section className='flex min-w-0 flex-col space-y-3 rounded-xl border bg-card p-4 shadow-xs'>
            <ExportSummary
              review={review.data}
              error={error}
              loading={list.isFetching || review.isFetching}
              retry={() => void list.refetch()}
            />
          </section>
        </div>

        <section className='space-y-2.5'>
          <h4 className='text-sm font-medium'>{t('exportFormats')}</h4>
          <div className='grid gap-3 sm:grid-cols-2'>
            {formats.map((mode) => {
              const checked = modes[mode]
              return (
                <Label
                  key={mode}
                  className={cn(
                    'cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors',
                    checked
                      ? 'border-primary bg-primary/5 ring-1 ring-primary'
                      : 'border-border bg-card hover:bg-muted/30',
                  )}
                >
                  <Checkbox
                    className='mt-0.5'
                    checked={checked}
                    disabled={download.isPending}
                    onCheckedChange={(value) =>
                      setModes({ ...modes, [mode]: value === true })
                    }
                  />
                  <div className='min-w-0 flex-1 space-y-1'>
                    <div className='flex flex-wrap items-center gap-1.5'>
                      <span className='text-sm font-medium'>{t(mode)}</span>
                      <code className='rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] font-normal text-muted-foreground'>
                        {t(`${mode}Ext`)}
                      </code>
                    </div>
                    <p className='text-xs font-normal leading-relaxed text-muted-foreground'>
                      {t(`${mode}Desc`)}
                    </p>
                  </div>
                </Label>
              )
            })}
          </div>
        </section>
      </div>

      <DialogFooter className='shrink-0 border-t bg-muted/20 px-6 py-3.5'>
        <DialogClose asChild>
          <Button variant='outline' disabled={download.isPending}>
            {t('cancel')}
          </Button>
        </DialogClose>
        <Button
          variant='outline'
          disabled={download.isPending || list.isFetching || review.isFetching}
          onClick={() => void list.refetch()}
        >
          <RefreshCwIcon className='size-4' />
          {t('refreshReview')}
        </Button>
        <Button
          disabled={
            !ready ||
            (!modes.portable && !modes.standalone) ||
            download.isPending
          }
          onClick={() => ready && download.mutate(ready.review_hash)}
        >
          {download.isPending ? (
            <Loader2 className='size-4 animate-spin' />
          ) : (
            <DownloadIcon className='size-4' />
          )}
          {t(download.isPending ? 'downloading' : 'download')}
        </Button>
      </DialogFooter>
    </div>
  )
}

function ExportSummary({
  review,
  error,
  loading,
  retry,
}: {
  review?: ExportReview
  error: Error | null
  loading: boolean
  retry: () => void
}) {
  const t = useTranslations('WorkflowPackage')
  if (loading)
    return (
      <div aria-busy='true' className='space-y-3'>
        <span className='sr-only'>{t('inspecting')}</span>
        <Skeleton className='h-5 w-1/2' />
        <Skeleton className='h-20 w-full' />
        <Skeleton className='h-14 w-full' />
      </div>
    )
  if (error)
    return (
      <Alert variant='destructive'>
        <AlertDescription className='space-y-2'>
          <p>{t('reviewFailed', { message: error.message })}</p>
          <Button size='sm' variant='outline' onClick={retry}>
            {t('retry')}
          </Button>
        </AlertDescription>
      </Alert>
    )
  if (!review)
    return (
      <div className='flex flex-1 items-center justify-center rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground'>
        {t('chooseWorkflows')}
      </div>
    )

  const names = new Map(review.workflows.map((w) => [w.uid, w.name]))
  const { databases, input_requirements: inputs } = review.resources

  return (
    <div className='space-y-3'>
      <div className='space-y-1.5'>
        <h3 className='text-sm font-medium tabular-nums'>
          {t('order', { count: review.execution_order.length })}
        </h3>
        <ol className='max-h-28 space-y-1 overflow-y-auto text-xs'>
          {review.execution_order.map((uid, index) => {
            const name = names.get(uid) ?? uid
            return (
              <li key={uid} className='flex items-center gap-2'>
                <span className='inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-primary/10 font-mono text-[10px] font-medium tabular-nums text-primary'>
                  {index + 1}
                </span>
                <span className='min-w-0 flex-1 truncate' title={name}>
                  {name}
                </span>
              </li>
            )
          })}
        </ol>
      </div>

      <div className='flex flex-wrap gap-1.5'>
        <Badge variant='secondary' className='tabular-nums'>
          {t('officialCount', { count: review.prebuilt_tools.length })}
        </Badge>
        <Badge variant='outline' className='tabular-nums'>
          {t('customCount', { count: review.custom_tools.length })}
        </Badge>
      </div>

      <div className='max-h-28 space-y-2 overflow-y-auto border-t pt-2.5 text-xs'>
        <div className='space-y-1'>
          <span className='font-medium text-muted-foreground tabular-nums'>
            {t('databases')} ({databases.length})
          </span>
          {databases.length > 0 ? (
            <div className='flex flex-wrap gap-1'>
              {databases.map((db) => (
                <span
                  key={db.resource_ref}
                  className='rounded bg-muted px-1.5 py-0.5 text-[11px]'
                >
                  {db.name}
                </span>
              ))}
            </div>
          ) : (
            <p className='text-muted-foreground'>{t('none')}</p>
          )}
        </div>

        <div className='space-y-1'>
          <span className='font-medium text-muted-foreground tabular-nums'>
            {t('inputs')} ({inputs.length})
          </span>
          {inputs.length > 0 ? (
            <div className='flex flex-wrap gap-1'>
              {inputs.map((input) => (
                <code
                  key={`${input.kind}:${input.ref}:${input.required_index.join(',')}`}
                  className='rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]'
                >
                  {[input.ref, ...input.required_index].join(' / ')}
                </code>
              ))}
            </div>
          ) : (
            <p className='text-muted-foreground'>{t('none')}</p>
          )}
        </div>
      </div>

      <PackageWarnings warnings={review.warnings} />
    </div>
  )
}
