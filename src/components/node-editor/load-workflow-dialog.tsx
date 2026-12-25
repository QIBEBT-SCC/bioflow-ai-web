'use client'

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  PageContainer,
  PageHeader,
  PageShell,
} from '@/components/layout/page-shell'
import { SubgraphPreview } from '@/components/subgraph/subgraph-preview'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  relevanceOf,
  WorkflowLibrarySearch,
  WorkflowRelevanceBadge,
  WorkflowSearchFooter,
  WorkflowSearchResults,
} from '@/components/workflow/workflow-library-search'
import { useAuth } from '@/hooks/use-auth-query'
import { useProjects } from '@/hooks/use-project'
import { useAddWorkflowToProject } from '@/hooks/use-project-workflow'
import { useDeleteWorkflow, useWorkflow } from '@/hooks/use-workflow'
import { useWorkflowLibrarySearch } from '@/hooks/use-workflow-library-search'
import { WorkflowType } from '@/types/workflow'

export function TemplatePreview({
  uid,
  onClose,
}: {
  uid: string
  onClose: () => void
}) {
  const { data, error } = useWorkflow(uid)
  const t = useTranslations('Project.workflow')
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-6xl'>
        <DialogHeader>
          <DialogTitle>{data?.name ?? t('preview')}</DialogTitle>
          <DialogDescription>
            {error?.message ?? data?.description}
          </DialogDescription>
        </DialogHeader>
        {data?.wf_type === WorkflowType.TEMPLATE && (
          <SubgraphPreview workflow={data.workflow} />
        )}
      </DialogContent>
    </Dialog>
  )
}

function ImportTemplate({
  uid,
  onClose,
}: {
  uid: string
  onClose: () => void
}) {
  const t = useTranslations('Project.workflow')
  const router = useRouter()
  const [project, setProject] = useState('')
  const [query, setQuery] = useState('')
  const { data, error } = useProjects(0, 20, 'my', 'recent', query)
  const mutation = useAddWorkflowToProject()
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('import.trigger')}</DialogTitle>
          <DialogDescription>
            {error?.message ?? t('chooseProject')}
          </DialogDescription>
        </DialogHeader>
        <Input
          aria-label={t('chooseProject')}
          placeholder={t('chooseProject')}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setProject('')
          }}
        />
        <Select value={project} onValueChange={setProject}>
          <SelectTrigger className='w-full'>
            <SelectValue placeholder={t('chooseProject')} />
          </SelectTrigger>
          <SelectContent>
            {data?.data.map((p) => (
              <SelectItem key={p.id} value={String(p.id)}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          disabled={!project || mutation.isPending}
          onClick={() =>
            mutation.mutate(
              { projectId: project, data: { template_uid: uid } },
              {
                onSuccess: (id) =>
                  router.push(`/editor?projectId=${project}&workflowUid=${id}`),
                onError: (e) => toast.error(e.message),
              },
            )
          }
        >
          {t('import.trigger')}
        </Button>
      </DialogContent>
    </Dialog>
  )
}

export function TemplateLibrary({ uid }: { uid: string | null }) {
  const t = useTranslations('Project.workflow')
  const { user } = useAuth()
  const search = useWorkflowLibrarySearch(true, 12, WorkflowType.TEMPLATE)
  const deletion = useDeleteWorkflow()
  const [preview, setPreview] = useState(uid)
  const [selected, setSelected] = useState('')
  return (
    <PageShell breadcrumbs={[{ label: t('library') }]}>
      <PageContainer>
        <PageHeader
          title={t('library')}
          description={t('import.description')}
        />
        <WorkflowLibrarySearch
          search={search}
          placeholder={t('import.searchPlaceholder')}
        />
        <WorkflowSearchResults
          search={search}
          emptyLabel={t('import.empty')}
          noMatchesLabel={t('import.noMatches')}
        >
          <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-3'>
            {search.results.map((item) => {
              const score = relevanceOf(item)
              return (
                <Card key={item.uid} className='min-w-0'>
                  <CardHeader>
                    <CardTitle className='truncate' title={item.name}>
                      {item.name}
                    </CardTitle>
                    <CardDescription className='line-clamp-3 wrap-break-word'>
                      {item.description || t('import.noDescription')}
                    </CardDescription>
                    {score !== undefined && (
                      <WorkflowRelevanceBadge score={score} />
                    )}
                  </CardHeader>
                  <CardFooter className='mt-auto flex flex-wrap gap-2'>
                    <Button
                      variant='outline'
                      size='sm'
                      onClick={() => setPreview(item.uid)}
                    >
                      {t('preview')}
                    </Button>
                    <Button size='sm' onClick={() => setSelected(item.uid)}>
                      {t('import.trigger')}
                    </Button>
                    {user?.id === item.owner_id && (
                      <Button
                        variant='ghost'
                        size='sm'
                        className='text-destructive'
                        disabled={deletion.isPending}
                        onClick={() => {
                          if (window.confirm(t('deleteTemplateConfirm')))
                            deletion.mutate(item.uid, {
                              onSuccess: search.invalidateSemantic,
                            })
                        }}
                      >
                        {t('deleteTemplate')}
                      </Button>
                    )}
                  </CardFooter>
                </Card>
              )
            })}
          </div>
        </WorkflowSearchResults>
        <WorkflowSearchFooter search={search} pageSize={12} />
        {preview && (
          <TemplatePreview uid={preview} onClose={() => setPreview(null)} />
        )}
        {selected && (
          <ImportTemplate uid={selected} onClose={() => setSelected('')} />
        )}
      </PageContainer>
    </PageShell>
  )
}
