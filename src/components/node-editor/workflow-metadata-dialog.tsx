'use client'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useUpdateWorkflow, useWorkflow } from '@/hooks/use-workflow'
import { useNodeEditorStore } from '@/stores/nodeviewStore'
import { type Workflow, WorkflowType } from '@/types/workflow'

function MetadataForm({
  uid,
  initialWorkflow,
  onSaved,
}: {
  uid: string
  initialWorkflow: Workflow
  onSaved: () => void
}) {
  const t = useTranslations('editor.save_as_dialog')
  const id = useId()
  const [base] = useState(initialWorkflow)
  const [enabled, setEnabled] = useState(initialWorkflow.enabled ?? true)
  const [name, setName] = useState(initialWorkflow.name)
  const [description, setDescription] = useState(initialWorkflow.description)
  const [isPublic, setPublic] = useState(initialWorkflow.public)
  const mutation = useUpdateWorkflow(
    initialWorkflow.project_id ? String(initialWorkflow.project_id) : undefined,
  )
  return (
    <form
      className='space-y-4'
      onSubmit={(event) => {
        event.preventDefault()
        mutation.mutate(
          {
            uid,
            data: {
              name: name.trim(),
              description: description.trim(),
              public: initialWorkflow.project_id ? undefined : isPublic,
              revision: base.revision,
              enabled: base.project_id ? enabled : undefined,
            },
          },
          { onSuccess: onSaved },
        )
      }}
    >
      <div className='space-y-2'>
        <Label htmlFor={`${id}-name`}>{t('name_label')}</Label>
        <Input
          id={`${id}-name`}
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
        />
      </div>
      <div className='space-y-2'>
        <Label htmlFor={`${id}-description`}>{t('description_label')}</Label>
        <Textarea
          id={`${id}-description`}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          required={initialWorkflow.wf_type === WorkflowType.SUBMODULE}
        />
      </div>
      {initialWorkflow.project_id && (
        <div className='flex items-center gap-2'>
          <Switch id={id} checked={enabled} onCheckedChange={setEnabled} />
          <Label htmlFor={id}>{t('enabled')}</Label>
        </div>
      )}
      {!initialWorkflow.project_id && (
        <div className='flex items-center gap-2'>
          <Switch
            id={`${id}-public`}
            checked={isPublic}
            onCheckedChange={setPublic}
          />
          <Label htmlFor={`${id}-public`}>{t('public')}</Label>
        </div>
      )}
      <Button
        type='submit'
        disabled={
          mutation.isPending ||
          !name.trim() ||
          (initialWorkflow.wf_type === WorkflowType.SUBMODULE &&
            !description.trim())
        }
      >
        {t('confirm')}
      </Button>
    </form>
  )
}

export function WorkflowMetadataDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('editor.subgraph')
  const uid = useNodeEditorStore((state) => state.currentWorkflowUid)
  const projectId = useSearchParams().get('projectId') ?? undefined
  const { data } = useWorkflow(uid, projectId)
  if (!uid || !data) return null
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('metadata')}</DialogTitle>
          <DialogDescription>{data.name}</DialogDescription>
        </DialogHeader>
        {open && (
          <MetadataForm
            key={uid}
            uid={uid}
            initialWorkflow={data}
            onSaved={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
