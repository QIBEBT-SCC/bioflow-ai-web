'use client'

import { skipToken, useQuery } from '@tanstack/react-query'
import { FileArchiveIcon } from 'lucide-react'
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
      <DialogContent className='max-h-[90dvh] grid-cols-1 gap-4 overflow-y-auto sm:max-w-3xl'>
        <DialogHeader>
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
    <div className='min-w-0 space-y-4'>
      <Label className='grid gap-2'>
        {t('upload')}
        <Input
          type='file'
          accept='.bflow.zip'
          disabled={busy || inspect.isFetching}
          onChange={(event) => {
            form.selectFile(event.target.files?.[0])
          }}
        />
      </Label>
      {inspect.isFetching && (
        <div aria-busy='true'>
          <span className='sr-only'>{t('inspecting')}</span>
          <Skeleton className='h-28' />
        </div>
      )}
      {inspect.error && (
        <Alert variant='destructive'>
          <AlertDescription>
            {t('reviewFailed', { message: inspect.error.message })}
          </AlertDescription>
        </Alert>
      )}
      {review && issues && (
        <>
          <WorkflowPackagePreview review={review} />
          {!projectId && (
            <div className='grid gap-3 sm:grid-cols-2'>
              <Label className='flex-col items-stretch'>
                {tc('name')}
                <Input
                  value={form.name}
                  required
                  onChange={(event) =>
                    setDraft({ ...draft, name: event.target.value })
                  }
                />
              </Label>
              <Label className='flex-col items-stretch'>
                {tc('projectDescription')}
                <Textarea
                  value={form.description}
                  onChange={(event) =>
                    setDraft({ ...draft, description: event.target.value })
                  }
                />
              </Label>
            </div>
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
              <AlertDescription>{message}</AlertDescription>
            </Alert>
          ))}
          {issues.invalid && (
            <p className='text-sm text-destructive'>{t('invalidBinding')}</p>
          )}
          {issues.unresolved && (
            <p className='text-sm text-warning'>{t('resolveMarks')}</p>
          )}
        </>
      )}
      <DialogFooter className='sticky -bottom-6 border-t bg-popover py-4'>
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
            {t('refreshReview')}
          </Button>
        )}
        <Button disabled={!form.canSubmit} onClick={form.submit}>
          {t(
            form.commit.isPending
              ? 'importing'
              : projectId
                ? 'confirm'
                : 'create',
          )}
        </Button>
      </DialogFooter>
    </div>
  )
}
