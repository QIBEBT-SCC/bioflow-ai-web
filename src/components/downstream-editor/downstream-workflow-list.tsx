'use client'

import {
  BarChart3Icon,
  FileOutputIcon,
  MoreVerticalIcon,
  PlusIcon,
  SparklesIcon,
  Trash2Icon,
  WorkflowIcon,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'
import { SectionCard } from '@/components/layout/section-card'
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
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { RunStatusBadge } from '@/components/workflow/run-status'
import {
  useCreateDownstreamWorkflow,
  useDeleteDownstreamWorkflow,
  useDownstreamWorkflows,
} from '@/hooks/use-downstream'
import type { RunStatus } from '@/lib/status'
import { useChatSidebarStore } from '@/stores/chat-sidebar-store'
import type {
  DownstreamRunStatus,
  DownstreamWorkflowSummary,
} from '@/types/downstream'

function toDisplayRunStatus(status: DownstreamRunStatus): RunStatus {
  if (status === 'cancelled') return 'blocked'
  return status
}

export function DownstreamWorkflowList({ projectId }: { projectId: string }) {
  const t = useTranslations('Downstream.list')
  const tStatus = useTranslations('Downstream.runStatus')
  const router = useRouter()
  const openChatSidebar = useChatSidebarStore((s) => s.open)

  const { data: workflows, isLoading } = useDownstreamWorkflows(projectId)
  const createMutation = useCreateDownstreamWorkflow(projectId)
  const deleteMutation = useDeleteDownstreamWorkflow(projectId)

  const [createOpen, setCreateOpen] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [initEnv, setInitEnv] = useState(true)
  const [deletingTarget, setDeletingTarget] =
    useState<DownstreamWorkflowSummary | null>(null)

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return
    try {
      const created = await createMutation.mutateAsync({
        name: trimmed,
        description: description.trim(),
        init_env: initEnv,
      })
      toast.success(t('createSuccess'))
      setCreateOpen(false)
      setName('')
      setDescription('')
      setInitEnv(true)
      router.push(`/project/${projectId}/downstream/${created.uid}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('createFailed'))
    }
  }

  const handleDelete = async () => {
    if (!deletingTarget) return
    try {
      await deleteMutation.mutateAsync(deletingTarget.uid)
      toast.success(t('deleteSuccess'))
      setDeletingTarget(null)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('deleteFailed'))
    }
  }

  const handleAiBuild = () => {
    openChatSidebar()
    toast.info(t('aiBuildHint'))
  }

  return (
    <>
      <SectionCard
        icon={<BarChart3Icon className='size-4' />}
        title={t('title')}
        description={t('description')}
        action={
          <div className='flex flex-wrap items-center gap-2'>
            <Button variant='outline' size='sm' onClick={handleAiBuild}>
              <SparklesIcon />
              {t('aiBuild')}
            </Button>
            <Button size='sm' onClick={() => setCreateOpen(true)}>
              <PlusIcon />
              {t('newBlank')}
            </Button>
          </div>
        }
      >
        {isLoading ? (
          <div
            aria-busy='true'
            className='grid gap-4 md:grid-cols-2 xl:grid-cols-3'
          >
            <span className='sr-only'>{t('loading')}</span>
            <Skeleton className='h-40 rounded-xl' />
            <Skeleton className='h-40 rounded-xl' />
            <Skeleton className='h-40 rounded-xl' />
          </div>
        ) : !workflows || workflows.length === 0 ? (
          <Empty className='border border-dashed py-12'>
            <EmptyHeader>
              <EmptyMedia variant='icon'>
                <BarChart3Icon className='size-5' />
              </EmptyMedia>
              <EmptyTitle>{t('emptyTitle')}</EmptyTitle>
              <EmptyDescription>{t('emptyDescription')}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <div className='flex flex-wrap items-center justify-center gap-2'>
                <Button variant='outline' size='sm' onClick={handleAiBuild}>
                  <SparklesIcon />
                  {t('aiBuild')}
                </Button>
                <Button size='sm' onClick={() => setCreateOpen(true)}>
                  <PlusIcon />
                  {t('newBlank')}
                </Button>
              </div>
            </EmptyContent>
          </Empty>
        ) : (
          <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-3'>
            {workflows.map((wf) => (
              <Card
                key={wf.uid}
                className='group relative gap-3 p-5 transition-shadow hover:shadow-md hover:ring-primary/40'
              >
                <div className='flex items-start gap-3'>
                  <div className='flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary'>
                    <WorkflowIcon className='size-5' />
                  </div>
                  <div className='min-w-0 flex-1'>
                    <Link
                      href={`/project/${projectId}/downstream/${wf.uid}`}
                      className='block truncate font-semibold after:absolute after:inset-0 group-hover:text-primary'
                    >
                      {wf.name}
                    </Link>
                    <div className='mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground'>
                      <span className='tabular-nums'>
                        {t('nodeCount', { count: wf.node_count })}
                      </span>
                      {wf.latest_run && (
                        <RunStatusBadge
                          status={toDisplayRunStatus(wf.latest_run.status)}
                          label={tStatus(wf.latest_run.status)}
                        />
                      )}
                    </div>
                  </div>
                  <div className='relative z-10'>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant='ghost'
                          size='icon-sm'
                          aria-label={t('actions')}
                        >
                          <MoreVerticalIcon className='size-4' />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align='end'>
                        <DropdownMenuItem
                          variant='destructive'
                          onClick={() => setDeletingTarget(wf)}
                        >
                          <Trash2Icon />
                          {t('delete')}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>

                {wf.description && (
                  <p className='line-clamp-2 text-sm text-muted-foreground'>
                    {wf.description}
                  </p>
                )}

                {wf.outputs_preview.length > 0 && (
                  <div className='flex flex-wrap items-center gap-1.5 pt-1'>
                    {wf.outputs_preview.slice(0, 3).map((item) => (
                      <Badge
                        key={item}
                        variant='secondary'
                        className='max-w-44 gap-1 truncate font-mono text-[11px] font-normal'
                      >
                        <FileOutputIcon className='size-3 shrink-0' />
                        <span className='truncate'>{item}</span>
                      </Badge>
                    ))}
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </SectionCard>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <form onSubmit={(event) => void handleCreate(event)}>
            <DialogHeader>
              <DialogTitle>{t('createDialogTitle')}</DialogTitle>
              <DialogDescription>
                {t('createDialogDescription')}
              </DialogDescription>
            </DialogHeader>
            <div className='space-y-4 py-4'>
              <div className='space-y-2'>
                <Label htmlFor='ds-wf-name'>{t('nameLabel')}</Label>
                <Input
                  id='ds-wf-name'
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={t('namePlaceholder')}
                  maxLength={200}
                  required
                />
              </div>
              <div className='space-y-2'>
                <Label htmlFor='ds-wf-desc'>{t('descriptionLabel')}</Label>
                <Textarea
                  id='ds-wf-desc'
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder={t('descriptionPlaceholder')}
                  rows={3}
                  maxLength={2000}
                />
              </div>
              <div className='flex items-center justify-between gap-4 rounded-lg border p-3'>
                <div className='space-y-0.5'>
                  <Label htmlFor='ds-wf-init-env'>{t('initEnvLabel')}</Label>
                  <p className='text-xs text-muted-foreground'>
                    {t('initEnvHint')}
                  </p>
                </div>
                <Switch
                  id='ds-wf-init-env'
                  checked={initEnv}
                  onCheckedChange={setInitEnv}
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type='button'
                variant='outline'
                onClick={() => setCreateOpen(false)}
              >
                {t('cancel')}
              </Button>
              <Button
                type='submit'
                disabled={!name.trim() || createMutation.isPending}
              >
                {createMutation.isPending ? t('creating') : t('createConfirm')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deletingTarget)}
        onOpenChange={(open) => {
          if (!open) setDeletingTarget(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('deleteDialogTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('deleteDialogDescription', {
                name: deletingTarget?.name ?? '',
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handleDelete()}
              className='bg-destructive text-destructive-foreground hover:bg-destructive/90'
            >
              {deleteMutation.isPending ? t('deleting') : t('deleteConfirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
