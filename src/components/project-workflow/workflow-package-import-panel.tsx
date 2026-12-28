'use client'

import { skipToken, useQuery } from '@tanstack/react-query'
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  FileArchiveIcon,
  FolderPlusIcon,
  Loader2,
  RefreshCwIcon,
} from 'lucide-react'
import { nanoid } from 'nanoid'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { inspectWorkflowImport } from '@/app/actions/workflow-package'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import {
  useImportStaticTools,
  useImportWorkflowPackage,
} from '@/hooks/use-workflow-package'
import {
  emptyBindings,
  remainingBlockers,
} from '@/lib/workflow-package-bindings'
import { PackageFileDropzone } from './package-file-dropzone'
import { WorkflowPackageBindings } from './workflow-package-bindings'
import {
  ThirdPartyReview,
  WorkflowPackagePreview,
} from './workflow-package-preview'

export function ProjectFromPackageDialog() {
  const t = useTranslations('WorkflowPackage')
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant='outline'>
          <FileArchiveIcon />
          {t('createTitle')}
        </Button>
      </DialogTrigger>
      <DialogContent className='flex max-h-[88dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl'>
        <DialogHeader className='shrink-0 border-b px-6 py-4'>
          <DialogTitle>{t('createTitle')}</DialogTitle>
          <DialogDescription>{t('createHint')}</DialogDescription>
        </DialogHeader>
        <WorkflowPackageImportPanel onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

function usePackageImport(projectId: string | undefined, onClose: () => void) {
  const router = useRouter()
  const [draft, setDraft] = useState<{
    name?: string
    description?: string
    bindings: typeof emptyBindings
  }>({ bindings: emptyBindings })
  const [upload, setUpload] = useState<{ id: string; file: File }>()
  const inspect = useQuery({
    queryKey: ['workflow-package-inspect', projectId, upload?.id],
    queryFn: upload
      ? () => inspectWorkflowImport(upload.file, projectId)
      : skipToken,
    staleTime: Infinity,
    retry: false,
    gcTime: 0,
  })
  const register = useImportStaticTools()
  const commit = useImportWorkflowPackage(projectId)
  const review = inspect.isFetching || inspect.error ? undefined : inspect.data
  const name = draft.name ?? review?.project.name ?? ''
  const description = draft.description ?? review?.project.description ?? ''
  const issues = review ? remainingBlockers(review, draft.bindings) : null
  const busy = register.isPending || commit.isPending
  const canSubmit =
    !busy && issues?.blocked === false && Boolean(projectId || name.trim())
  const submit = () => {
    if (!review || !upload) return
    const options = {
      package_hash: review.package_hash,
      ...draft.bindings,
      ...(!projectId && { name: name.trim(), description }),
    }
    commit.mutate(
      { file: upload.file, options },
      {
        onSuccess: (result) => {
          onClose()
          if (!projectId)
            router.push(`/project/${result.project_id}?tab=workflows`)
        },
      },
    )
  }

  const selectFile = (file?: File) => {
    setDraft({ bindings: emptyBindings })
    setUpload(file && { id: nanoid(), file })
  }
  return {
    draft,
    setDraft,
    selectFile,
    file: upload?.file,
    inspect,
    register,
    commit,
    review,
    name,
    description,
    issues,
    busy,
    submit,
    hasFile: !!upload,
    canSubmit,
  }
}

export function WorkflowPackageImportPanel({
  projectId,
  onClose,
}: {
  projectId?: string
  onClose: () => void
}) {
  const t = useTranslations('WorkflowPackage')
  const tc = useTranslations('Project.create')
  const form = usePackageImport(projectId, onClose)
  const { draft, setDraft, inspect, review, issues, busy } = form

  return (
    <div className='flex min-h-0 flex-1 flex-col overflow-hidden'>
      <div className='min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5'>
        <PackageFileDropzone
          file={form.file}
          title={t('upload')}
          hint={t('uploadSubhint')}
          disabled={busy || inspect.isFetching}
          onSelect={form.selectFile}
        />

        {inspect.isFetching && (
          <div aria-busy='true' className='space-y-3'>
            <span className='sr-only'>{t('inspecting')}</span>
            <Skeleton className='h-24 rounded-xl' />
            <Skeleton className='h-36 rounded-xl' />
          </div>
        )}

        {inspect.error && (
          <Alert variant='destructive'>
            <AlertCircleIcon />
            <AlertDescription>
              {t('reviewFailed', { message: inspect.error.message })}
            </AlertDescription>
          </Alert>
        )}

        {review && issues && (
          <div className='space-y-4'>
            <WorkflowPackagePreview review={review} ready={!issues.blocked} />

            {!projectId && (
              <section className='space-y-3 rounded-xl border bg-card p-4 shadow-xs'>
                <div className='flex items-center gap-2'>
                  <FolderPlusIcon className='size-4 text-primary' />
                  <h4 className='text-sm font-medium'>{t('projectInfo')}</h4>
                </div>
                <div className='grid gap-4 sm:grid-cols-2'>
                  <div className='space-y-1.5'>
                    <Label htmlFor='pkg-project-name'>
                      {tc('name')} <span className='text-destructive'>*</span>
                    </Label>
                    <Input
                      id='pkg-project-name'
                      value={form.name}
                      required
                      onChange={(event) =>
                        setDraft({ ...draft, name: event.target.value })
                      }
                    />
                  </div>
                  <div className='space-y-1.5'>
                    <Label htmlFor='pkg-project-desc'>
                      {tc('projectDescription')}
                    </Label>
                    <Textarea
                      id='pkg-project-desc'
                      rows={2}
                      value={form.description}
                      onChange={(event) =>
                        setDraft({ ...draft, description: event.target.value })
                      }
                    />
                  </div>
                </div>
              </section>
            )}

            {review.third_party_tools.length > 0 && (
              <ThirdPartyReview
                key={review.package_hash}
                review={review}
                pending={form.register.isPending}
                register={(tools) =>
                  form.register.mutate(tools, {
                    onSuccess: () => void inspect.refetch(),
                  })
                }
              />
            )}

            <WorkflowPackageBindings
              review={review}
              value={draft.bindings}
              onChange={(bindings) => setDraft({ ...draft, bindings })}
            />

            {issues.other.map((message) => (
              <Alert key={message} variant='destructive'>
                <AlertCircleIcon />
                <AlertDescription>{message}</AlertDescription>
              </Alert>
            ))}

            {issues.invalid && (
              <Alert variant='destructive'>
                <AlertCircleIcon />
                <AlertDescription>{t('invalidBinding')}</AlertDescription>
              </Alert>
            )}

            {issues.unresolved && (
              <Alert variant='warning'>
                <AlertCircleIcon />
                <AlertDescription>{t('resolveMarks')}</AlertDescription>
              </Alert>
            )}
          </div>
        )}
      </div>

      <DialogFooter className='shrink-0 items-center justify-between border-t bg-muted/20 px-6 py-3.5 sm:justify-between'>
        <div className='hidden items-center gap-1.5 text-xs sm:flex'>
          {review && issues && !issues.blocked && (
            <span className='inline-flex items-center gap-1.5 text-success'>
              <CheckCircle2Icon className='size-4' />
              {t('readyToImport')}
            </span>
          )}
        </div>
        <div className='flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row'>
          <DialogClose asChild>
            <Button variant='outline' disabled={busy}>
              {t('cancel')}
            </Button>
          </DialogClose>
          {form.hasFile && !inspect.isFetching && (
            <Button
              variant='outline'
              disabled={busy}
              onClick={() => void inspect.refetch()}
            >
              <RefreshCwIcon className='size-4' />
              {t('refreshReview')}
            </Button>
          )}
          <Button disabled={!form.canSubmit} onClick={form.submit}>
            {form.commit.isPending && (
              <Loader2 className='size-4 animate-spin' />
            )}
            {t(
              form.commit.isPending
                ? 'importing'
                : projectId
                  ? 'confirm'
                  : 'create',
            )}
          </Button>
        </div>
      </DialogFooter>
    </div>
  )
}
