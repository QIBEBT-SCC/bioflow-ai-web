'use client'

import { useQueryClient } from '@tanstack/react-query'
import { cn } from 'cn'
import { Loader2Icon, SquareIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { useCancelProjectWorkflowRuns } from '@/hooks/use-project-workflow'
import { useCancelRun } from '@/hooks/use-run'
import { ClientApiError } from '@/lib/api-client'
import { invalidateAndBroadcast } from '@/lib/cache-sync'
import {
  monitorQueryKeys,
  projectQueryKeys,
  runQueryKeys,
} from '@/lib/query-keys'

interface CancelRunButtonProps {
  runUid: string
  runName: string
  isCancelling?: boolean
  variant?: 'ghost' | 'outline' | 'destructive'
  size?: 'sm' | 'default'
  className?: string
}

/** Stop button with confirmation dialog for a single top-level workflow run. */
export function CancelRunButton({
  runUid,
  runName,
  isCancelling = false,
  variant = 'outline',
  size = 'sm',
  className,
}: CancelRunButtonProps) {
  const t = useTranslations('workflowMonitor.cancel')
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const cancelMutation = useCancelRun()

  const busy = isCancelling || cancelMutation.isPending

  const handleConfirm = async () => {
    try {
      const updated = await cancelMutation.mutateAsync(runUid)
      setOpen(false)
      toast.success(t(updated.settled ? 'stopped' : 'cancellingToast'))
    } catch (error) {
      setOpen(false)
      if (error instanceof ClientApiError && error.status === 409) {
        toast.info(t('alreadyFinished'))
        await invalidateAndBroadcast(queryClient, [
          runQueryKeys.detail(runUid),
          monitorQueryKeys.all,
          projectQueryKeys.all,
        ])
      } else {
        toast.error(t('failed'))
      }
    }
  }

  if (isCancelling) {
    return (
      <Button
        type='button'
        variant={variant}
        size={size}
        className={cn('text-muted-foreground', className)}
        disabled
      >
        <Loader2Icon
          className={cn(
            'animate-spin',
            variant === 'ghost' ? 'size-3' : 'size-3.5',
          )}
        />
        {t('stopping')}
      </Button>
    )
  }

  const triggerClassName =
    variant === 'destructive'
      ? className
      : variant === 'ghost'
        ? cn(
            'text-muted-foreground hover:bg-destructive/10 hover:text-destructive',
            className,
          )
        : cn(
            'text-foreground hover:border-destructive/40 hover:bg-destructive/5 hover:text-destructive',
            className,
          )

  const iconClassName =
    variant === 'ghost'
      ? 'size-3'
      : variant === 'outline'
        ? 'size-3.5 text-muted-foreground group-hover/button:text-destructive'
        : 'size-3.5'

  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) =>
        !cancelMutation.isPending && setOpen(nextOpen)
      }
    >
      <AlertDialogTrigger asChild>
        <Button
          type='button'
          variant={variant}
          size={size}
          className={triggerClassName}
          disabled={busy}
        >
          <SquareIcon className={iconClassName} />
          {t('stop')}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('dialogTitle')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('dialogDescription', { name: runName })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={cancelMutation.isPending}>
            {t('cancel')}
          </AlertDialogCancel>
          <Button
            type='button'
            variant='destructive'
            onClick={handleConfirm}
            disabled={cancelMutation.isPending}
          >
            {cancelMutation.isPending && (
              <Loader2Icon className='size-4 animate-spin' />
            )}
            {t(cancelMutation.isPending ? 'stopping' : 'confirm')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

interface CancelWorkflowRunsButtonProps {
  projectId: string
  workflowUid: string
  workflowName: string
  activeCount: number
  isCancelling: boolean
  isProjectLevel: boolean
}

/** Batch stop button replacing the Run button on a project workflow row while active. */
export function CancelWorkflowRunsButton({
  projectId,
  workflowUid,
  workflowName,
  activeCount,
  isCancelling,
  isProjectLevel,
}: CancelWorkflowRunsButtonProps) {
  const t = useTranslations('Project.workflow')
  const [open, setOpen] = useState(false)
  const cancelMutation = useCancelProjectWorkflowRuns()

  const handleConfirm = async () => {
    try {
      const result = await cancelMutation.mutateAsync({
        projectId,
        workflowUid,
      })
      setOpen(false)
      if (result.count > 0) {
        toast.success(t('stopSuccess', { count: result.count }))
      } else {
        toast.info(t('stopNoneActive'))
      }
    } catch {
      toast.error(t('stopFailed'))
    }
  }

  if (isCancelling) {
    return (
      <Button
        type='button'
        variant='outline'
        size='sm'
        className='text-muted-foreground'
        disabled
      >
        <Loader2Icon className='size-3.5 animate-spin' />
        {t('stopping')}
      </Button>
    )
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) =>
        !cancelMutation.isPending && setOpen(nextOpen)
      }
    >
      <AlertDialogTrigger asChild>
        <Button
          type='button'
          variant='outline'
          size='sm'
          className='text-foreground hover:border-destructive/40 hover:bg-destructive/5 hover:text-destructive'
          disabled={cancelMutation.isPending}
        >
          <SquareIcon className='size-3.5 text-muted-foreground group-hover/button:text-destructive' />
          {t('stop')}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('stopDialogTitle')}</AlertDialogTitle>
          <AlertDialogDescription>
            {isProjectLevel
              ? t('stopProjectDescription', { workflowName })
              : t('stopDialogDescription', {
                  workflowName,
                  count: activeCount,
                })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={cancelMutation.isPending}>
            {t('cancel')}
          </AlertDialogCancel>
          <Button
            type='button'
            variant='destructive'
            onClick={handleConfirm}
            disabled={cancelMutation.isPending}
          >
            {cancelMutation.isPending && (
              <Loader2Icon className='size-4 animate-spin' />
            )}
            {t(cancelMutation.isPending ? 'stopping' : 'confirmStop')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
