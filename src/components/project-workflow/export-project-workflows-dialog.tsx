'use client'

import { useMutation, useQuery } from '@tanstack/react-query'
import { DownloadIcon, PackageOpenIcon } from 'lucide-react'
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
      <DialogContent className='max-h-[90dvh] grid-cols-1 gap-4 overflow-y-auto sm:max-w-3xl'>
        <DialogHeader>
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
    <>
      <div className='grid gap-4 sm:grid-cols-2'>
        <div className='space-y-3'>
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <h3 className='font-medium'>
              {t('selection', {
                count: selected.length,
                total: workflows.length,
              })}
            </h3>
            <Button
              variant='ghost'
              size='xs'
              disabled={download.isPending}
              onClick={() => setManual(selected.length ? new Set() : null)}
            >
              {t(selected.length ? 'clear' : 'enabledOnly')}
            </Button>
          </div>
          <ScrollArea className='h-48 rounded-lg border p-2'>
            {list.isLoading ? (
              <Skeleton className='h-36' />
            ) : !workflows.length ? (
              <p className='p-2 text-muted-foreground'>{tw('emptyTitle')}</p>
            ) : (
              workflows.map((w) => (
                <Label
                  key={w.workflow_uid}
                  className='cursor-pointer rounded-md px-2 py-2.5 hover:bg-muted/50'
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
                  <span className='min-w-0 flex-1 break-all'>
                    {w.workflow_name}
                  </span>
                  {!w.enabled && (
                    <Badge variant='secondary'>{tw('disabled')}</Badge>
                  )}
                </Label>
              ))
            )}
          </ScrollArea>
          <Label>
            <Switch
              checked={upstream}
              onCheckedChange={setUpstream}
              disabled={download.isPending}
            />
            {t('upstream')}
          </Label>
        </div>
        <div className='min-w-0 space-y-3 rounded-xl border bg-muted/20 p-4'>
          <ExportSummary
            review={review.data}
            error={error}
            loading={list.isFetching || review.isFetching}
            retry={() => void list.refetch()}
          />
        </div>
      </div>
      <div className='flex flex-wrap gap-4 border-t pt-4'>
        {formats.map((mode) => (
          <Label key={mode} className='leading-5'>
            <Checkbox
              checked={modes[mode]}
              disabled={download.isPending}
              onCheckedChange={(checked) =>
                setModes({ ...modes, [mode]: checked === true })
              }
            />
            {t(mode)}
          </Label>
        ))}
      </div>
      <DialogFooter>
        <Button
          variant='outline'
          disabled={download.isPending || list.isFetching || review.isFetching}
          onClick={() => void list.refetch()}
        >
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
          <DownloadIcon />
          {t(download.isPending ? 'downloading' : 'download')}
        </Button>
      </DialogFooter>
    </>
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
      <div aria-busy='true'>
        <span className='sr-only'>{t('inspecting')}</span>
        <Skeleton className='h-44' />
      </div>
    )
  if (error)
    return (
      <Alert variant='destructive'>
        <AlertDescription>
          {t('reviewFailed', { message: error.message })}
        </AlertDescription>
        <Button size='sm' variant='outline' onClick={retry}>
          {t('retry')}
        </Button>
      </Alert>
    )
  if (!review)
    return <p className='text-muted-foreground'>{t('chooseWorkflows')}</p>
  const names = new Map(review.workflows.map((w) => [w.uid, w.name]))
  const { databases, input_requirements: inputs } = review.resources
  return (
    <>
      <h3 className='font-medium'>
        {t('order', { count: review.execution_order.length })}
      </h3>
      <ol className='max-h-32 list-inside list-decimal overflow-auto break-words text-sm'>
        {review.execution_order.map((uid) => (
          <li key={uid}>{names.get(uid)}</li>
        ))}
      </ol>
      <div className='flex flex-wrap gap-2'>
        <Badge variant='outline'>
          {t('officialCount', { count: review.prebuilt_tools.length })}
        </Badge>
        <Badge variant='outline'>
          {t('customCount', { count: review.custom_tools.length })}
        </Badge>
      </div>
      <div className='max-h-32 space-y-1 overflow-auto break-all text-xs text-muted-foreground'>
        <p>
          {t('databases', { count: databases.length })}{' '}
          {databases.map((db) => db.name).join(' · ')}
        </p>
        <p>
          {t('inputs', { count: inputs.length })}{' '}
          {inputs
            .map((input) => [input.ref, ...input.required_index].join(' / '))
            .join(' · ')}
        </p>
      </div>
      <PackageWarnings warnings={review.warnings} />
    </>
  )
}
