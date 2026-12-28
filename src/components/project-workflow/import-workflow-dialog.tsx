'use client'

import { cn } from 'cn'
import {
  FileArchiveIcon,
  LayersIcon,
  LibraryIcon,
  Loader2,
  PlusIcon,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'
import { TemplatePreview } from '@/components/node-editor/load-workflow-dialog'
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
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  relevanceOf,
  WorkflowLibrarySearch,
  WorkflowRelevanceBadge,
  WorkflowSearchFooter,
  WorkflowSearchResults,
} from '@/components/workflow/workflow-library-search'
import { useAddWorkflowToProject } from '@/hooks/use-project-workflow'
import { useWorkflowLibrarySearch } from '@/hooks/use-workflow-library-search'
import { ExecutionScope, WorkflowType } from '@/types/workflow'
import { WorkflowPackageImportPanel } from './workflow-package-import-panel'

interface ImportWorkflowDialogProps {
  projectId: string
}

export function ImportWorkflowDialog({ projectId }: ImportWorkflowDialogProps) {
  const t = useTranslations('Project.workflow.import')
  const tp = useTranslations('WorkflowPackage')
  const tWorkflow = useTranslations('Project.workflow')
  const [open, setOpen] = useState(false)
  const [selectedWorkflows, setSelectedWorkflows] = useState<Set<string>>(
    new Set(),
  )
  const [preview, setPreview] = useState('')
  const pageSize = 20
  const search = useWorkflowLibrarySearch(open, pageSize, WorkflowType.TEMPLATE)
  const workflows = search.results
  const addWorkflowMutation = useAddWorkflowToProject(projectId)

  const handleOpenChange = (next: boolean) => {
    search.reset()
    setOpen(next)
  }

  const toggleWorkflow = (uid: string) => {
    setSelectedWorkflows((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(uid)) {
        newSet.delete(uid)
      } else {
        newSet.add(uid)
      }
      return newSet
    })
  }

  const handleImport = async () => {
    if (selectedWorkflows.size === 0) {
      toast.error(t('selectAtLeastOne'))
      return
    }

    const failed = new Set<string>()
    await Promise.all(
      Array.from(selectedWorkflows, async (template_uid) => {
        try {
          await addWorkflowMutation.mutateAsync({
            projectId,
            data: { template_uid },
          })
        } catch (error) {
          failed.add(template_uid)
          toast.error(
            error instanceof Error ? error.message : t('importFailed'),
          )
        }
      }),
    )
    const count = selectedWorkflows.size - failed.size
    if (count) toast.success(t('importSuccess', { count }))
    setSelectedWorkflows(failed)
    if (!failed.size) handleOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button>
          <PlusIcon className='size-4' />
          {t('trigger')}
        </Button>
      </DialogTrigger>
      <DialogContent className='flex max-h-[88dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl'>
        <DialogHeader className='shrink-0 border-b px-6 py-4'>
          <DialogTitle>{t('trigger')}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>

        <Tabs
          defaultValue='library'
          className='flex min-h-0 flex-1 flex-col gap-0 overflow-hidden'
        >
          <div className='shrink-0 border-b bg-muted/20 px-6 py-3'>
            <TabsList>
              <TabsTrigger value='library' className='px-3'>
                <LibraryIcon className='size-4' />
                {tp('library')}
              </TabsTrigger>
              <TabsTrigger value='package' className='px-3'>
                <FileArchiveIcon className='size-4' />
                {tp('package')}
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent
            value='library'
            className='flex min-h-0 flex-1 flex-col overflow-hidden'
          >
            <div className='flex min-h-0 flex-1 flex-col gap-4 px-6 py-4'>
              <WorkflowLibrarySearch
                search={search}
                placeholder={t('searchPlaceholder')}
              />

              <ScrollArea className='h-[min(42dvh,24rem)] w-full rounded-xl border p-3'>
                <WorkflowSearchResults
                  search={search}
                  emptyLabel={t('empty')}
                  noMatchesLabel={t('noMatches')}
                  skeletonRows={5}
                >
                  <div className='min-w-0 space-y-2'>
                    {workflows.map((workflow) => {
                      const isSelected = selectedWorkflows.has(workflow.uid)
                      const isProjectLevel =
                        workflow.execution_scope ===
                        ExecutionScope.PROJECT_LEVEL
                      const relevance = relevanceOf(workflow)

                      return (
                        <div
                          key={workflow.uid}
                          className={cn(
                            'flex w-full min-w-0 items-start gap-3 rounded-lg border p-3 transition-colors',
                            isSelected
                              ? 'border-primary bg-primary/5'
                              : 'hover:bg-muted/50',
                          )}
                        >
                          <Checkbox
                            aria-label={workflow.name}
                            checked={isSelected}
                            onCheckedChange={() => toggleWorkflow(workflow.uid)}
                          />
                          <button
                            type='button'
                            className='min-w-0 flex-1 space-y-2 text-left'
                            onClick={() => toggleWorkflow(workflow.uid)}
                          >
                            <div className='min-w-0 space-y-1.5'>
                              <h4
                                className='truncate text-sm font-medium'
                                title={workflow.name}
                              >
                                {workflow.name}
                              </h4>
                              <div className='flex flex-wrap items-center gap-1.5'>
                                <Badge
                                  variant='outline'
                                  className={cn(
                                    'h-5 max-w-full gap-1 rounded px-1.5 text-[11px]',
                                    isProjectLevel
                                      ? 'border-info/30 bg-info/10 text-info'
                                      : 'border-primary/30 bg-primary/5 text-primary',
                                  )}
                                >
                                  <LayersIcon className='size-3' />
                                  {isProjectLevel
                                    ? tWorkflow('projectLevel')
                                    : tWorkflow('sampleLevel')}
                                </Badge>
                                {relevance !== undefined && (
                                  <WorkflowRelevanceBadge score={relevance} />
                                )}
                              </div>
                            </div>
                            <p className='line-clamp-2 wrap-break-word text-xs text-muted-foreground'>
                              {workflow.description || t('noDescription')}
                            </p>
                          </button>
                          <Button
                            variant='outline'
                            size='sm'
                            onClick={() => setPreview(workflow.uid)}
                          >
                            {tWorkflow('preview')}
                          </Button>
                        </div>
                      )
                    })}
                  </div>
                </WorkflowSearchResults>
              </ScrollArea>

              <WorkflowSearchFooter search={search} pageSize={pageSize} />
            </div>

            {preview && (
              <TemplatePreview uid={preview} onClose={() => setPreview('')} />
            )}

            <DialogFooter className='shrink-0 border-t bg-muted/20 px-6 py-3.5'>
              <Button variant='outline' onClick={() => handleOpenChange(false)}>
                {t('cancel')}
              </Button>
              <Button
                onClick={handleImport}
                disabled={
                  selectedWorkflows.size === 0 || addWorkflowMutation.isPending
                }
              >
                {addWorkflowMutation.isPending ? (
                  <>
                    <Loader2 className='size-4 animate-spin' />
                    {t('importing')}
                  </>
                ) : (
                  t('importSelected', { count: selectedWorkflows.size })
                )}
              </Button>
            </DialogFooter>
          </TabsContent>

          <TabsContent
            value='package'
            className='flex min-h-0 flex-1 flex-col overflow-hidden'
          >
            <WorkflowPackageImportPanel
              projectId={projectId}
              onClose={() => handleOpenChange(false)}
            />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
