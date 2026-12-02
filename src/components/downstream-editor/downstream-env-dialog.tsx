'use client'

import CodeMirror from '@uiw/react-codemirror'
import {
  CheckCircle2Icon,
  Loader2Icon,
  RefreshCwIcon,
  SaveIcon,
  TerminalIcon,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'
import { toNodePayload } from '@/components/downstream-editor/layout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  useReplaceDownstreamWorkflow,
  useSyncDownstreamEnv,
} from '@/hooks/use-downstream'
import { statusToneClasses } from '@/lib/status'
import type { DownstreamWorkflowDetail } from '@/types/downstream'

export function DownstreamEnvDialog({
  projectId,
  workflow,
  isLocked,
  open,
  onOpenChangeAction,
}: {
  projectId: string
  workflow: DownstreamWorkflowDetail
  isLocked: boolean
  open: boolean
  onOpenChangeAction: (open: boolean) => void
}) {
  const t = useTranslations('Downstream.envDialog')
  const replaceMutation = useReplaceDownstreamWorkflow(projectId, workflow.uid)
  const syncMutation = useSyncDownstreamEnv(projectId, workflow.uid)

  const [pyprojectText, setPyprojectText] = useState(workflow.pyproject_toml)
  const [syncLog, setSyncLog] = useState('')

  const isDirty = pyprojectText !== workflow.pyproject_toml

  const handleSavePyproject = async () => {
    if (isLocked || !isDirty) return
    try {
      await replaceMutation.mutateAsync({
        ifMatch: workflow.revision,
        data: {
          name: workflow.name,
          description: workflow.description,
          nodes: workflow.nodes.map(toNodePayload),
          edges: workflow.edges,
          ui_layout: workflow.ui_layout,
          pyproject_toml: pyprojectText,
        },
      })
      toast.success(t('saveSuccess'))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('saveFailed'))
    }
  }

  const handleSync = async () => {
    if (isLocked) return
    try {
      const res = await syncMutation.mutateAsync(true)
      setSyncLog(res.log)
      toast.success(res.synced ? t('syncSuccess') : t('alreadySynced'))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('syncFailed'))
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChangeAction}>
      <DialogContent className='flex max-h-[90vh] flex-col sm:max-w-3xl'>
        <DialogHeader>
          <DialogTitle className='flex flex-wrap items-center gap-2'>
            <span>{t('title')}</span>
            <Badge
              variant='outline'
              className={
                workflow.env_synced
                  ? statusToneClasses.success.badge
                  : statusToneClasses.warning.badge
              }
            >
              {workflow.env_synced && <CheckCircle2Icon className='size-3' />}
              {workflow.env_synced ? t('synced') : t('needsSync')}
            </Badge>
          </DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>

        <div className='min-h-0 flex-1 space-y-4 overflow-y-auto py-1'>
          {workflow.dependencies.length > 0 && (
            <div className='space-y-1.5'>
              <p className='text-xs font-medium text-muted-foreground'>
                {t('dependencies')}
              </p>
              <div className='flex flex-wrap gap-1.5'>
                {workflow.dependencies.map((dep) => (
                  <Badge
                    key={dep}
                    variant='secondary'
                    className='font-mono text-xs font-normal'
                  >
                    {dep}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          <div className='space-y-1.5'>
            <div className='flex items-center justify-between'>
              <span className='font-mono text-xs text-muted-foreground'>
                pyproject.toml
              </span>
              <span className='font-mono text-xs text-muted-foreground'>
                {workflow.env_hash.slice(0, 12)}
              </span>
            </div>
            <div className='overflow-hidden rounded-lg border'>
              <CodeMirror
                value={pyprojectText}
                height='220px'
                theme='light'
                readOnly={isLocked}
                onChange={(val) => setPyprojectText(val)}
              />
            </div>
          </div>

          {syncLog && (
            <div className='space-y-1.5'>
              <div className='flex items-center gap-1.5 text-xs font-medium text-muted-foreground'>
                <TerminalIcon className='size-3.5' />
                <span>00_env_sync.log</span>
              </div>
              <pre className='max-h-48 overflow-auto rounded-lg border bg-muted/40 p-3 font-mono text-xs whitespace-pre-wrap'>
                {syncLog}
              </pre>
            </div>
          )}
        </div>

        <DialogFooter className='gap-2'>
          <Button
            type='button'
            variant='outline'
            disabled={isLocked || !isDirty || replaceMutation.isPending}
            onClick={() => void handleSavePyproject()}
          >
            {replaceMutation.isPending ? (
              <Loader2Icon className='animate-spin' />
            ) : (
              <SaveIcon />
            )}
            {t('savePyproject')}
          </Button>
          <Button
            type='button'
            disabled={isLocked || isDirty || syncMutation.isPending}
            onClick={() => void handleSync()}
          >
            {syncMutation.isPending ? (
              <Loader2Icon className='animate-spin' />
            ) : (
              <RefreshCwIcon />
            )}
            {t('syncEnv')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
