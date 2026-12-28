import { ChevronDownIcon, ShieldAlertIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/hooks/use-auth-query'
import { downloadBlob } from '@/lib/download'
import { formatImageTag } from '@/lib/image-utils'
import { UserRole } from '@/types/auth'
import { ToolType } from '@/types/tool'
import type { WorkflowDefinition } from '@/types/workflow'
import type { ImportReview } from '@/types/workflow-package'
import { PackageWarnings } from './workflow-package-notices'

function GraphPreview({
  graph,
  review,
}: {
  graph: WorkflowDefinition
  review: ImportReview
}) {
  const t = useTranslations('WorkflowPackage')
  const names = new Map([
    ...review.missing_prebuilt_tools.map(
      (tool) => [tool.uid, tool.name] as const,
    ),
    ...review.third_party_tools.map(
      ({ tool }) => [tool.uid, tool.name] as const,
    ),
  ])
  const numbers = new Map(
    graph.nodes.map((node, index) => [node.id, index + 1]),
  )
  return (
    <div className='space-y-2 break-all text-xs'>
      <div className='grid gap-2 sm:grid-cols-2'>
        {graph.nodes.map((node) => {
          const uid = node.type === 'tool' ? String(node.data.tool_uid) : ''
          const ports = review.tool_ports[uid]
          const nested = node.type === 'subgraph' || node.type === 'foreach'
          return (
            <div
              key={node.id}
              className='min-w-0 space-y-1 rounded-md border bg-background p-2'
            >
              <div className='font-medium'>
                {numbers.get(node.id)} ·{' '}
                {names.get(uid) ?? String(node.data.name ?? node.type)}
              </div>
              {uid && <code className='text-muted-foreground'>{uid}</code>}
              {ports && (
                <div className='text-muted-foreground'>
                  <div>
                    {t('portsIn')}{' '}
                    {ports.input_handles.map((h) => h.name).join(' · ') || '—'}
                  </div>
                  <div>
                    {t('portsOut')}{' '}
                    {ports.output_handles.map((h) => h.name).join(' · ') || '—'}
                  </div>
                </div>
              )}
              {nested && (
                <Collapsible>
                  <CollapsibleTrigger className='text-primary'>
                    {t('nested')}
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <GraphPreview
                      graph={node.data.workflow as WorkflowDefinition}
                      review={review}
                    />
                  </CollapsibleContent>
                </Collapsible>
              )}
            </div>
          )
        })}
      </div>
      {graph.edges.map((edge) => (
        <div key={edge.id} className='font-mono text-muted-foreground'>
          {numbers.get(edge.source)} · {edge.sourceHandle} →{' '}
          {numbers.get(edge.target)} · {edge.targetHandle}
        </div>
      ))}
    </div>
  )
}

export function WorkflowPackagePreview({ review }: { review: ImportReview }) {
  const t = useTranslations('WorkflowPackage')
  return (
    <>
      <section className='space-y-2'>
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <h3 className='break-all font-semibold'>{review.project.name}</h3>
          <Badge variant='secondary'>
            {t('reused', { count: review.reused_tools.length })}
          </Badge>
        </div>
        {review.project.description && (
          <p className='break-words text-muted-foreground'>
            {review.project.description}
          </p>
        )}
        <h4 className='font-medium'>
          {t('order', { count: review.workflows.length })}
        </h4>
        <div className='divide-y rounded-lg border'>
          {review.workflows.map(
            ({ uid, name, workflow, description }, index) => (
              <Collapsible key={uid}>
                <CollapsibleTrigger className='flex w-full items-center gap-2 p-3 text-left hover:bg-muted/50 aria-expanded:[&>svg]:rotate-180'>
                  <span className='flex-1 break-all'>
                    {index + 1} · {name}
                  </span>
                  <span className='text-xs text-muted-foreground'>
                    {t('graph', {
                      nodes: workflow.nodes.length,
                      edges: workflow.edges.length,
                    })}
                  </span>
                  <ChevronDownIcon className='size-4' />
                </CollapsibleTrigger>
                <CollapsibleContent className='space-y-2 bg-muted/40 p-3'>
                  {description && <p className='break-words'>{description}</p>}
                  <GraphPreview graph={workflow} review={review} />
                </CollapsibleContent>
              </Collapsible>
            ),
          )}
        </div>
      </section>
      <PackageWarnings warnings={review.warnings} />
      {review.missing_prebuilt_tools.length > 0 && (
        <Alert variant='destructive'>
          <ShieldAlertIcon />
          <AlertTitle>{t('missingOfficial')}</AlertTitle>
          <AlertDescription>
            {review.missing_prebuilt_tools.map((tool) => (
              <div key={tool.uid} className='break-all'>
                {tool.name} · <code>{tool.uid}</code>
              </div>
            ))}
          </AlertDescription>
        </Alert>
      )}
    </>
  )
}

export function ThirdPartyReview({
  review,
  register,
  pending,
}: {
  review: ImportReview
  register: (file: File) => void
  pending: boolean
}) {
  const t = useTranslations('WorkflowPackage')
  const tc = useTranslations('tool.ConfigForm')
  const { user } = useAuth()
  const admin = user?.role === UserRole.ADMIN
  const [checked, setChecked] = useState(false)
  const { third_party_tools: tools, missing_tools_payload: payload } = review
  const images = new Set(
    tools.filter((item) => !item.image_exists).map((item) => item.image.uid),
  )
  const existing = new Set(
    tools.filter((item) => item.image_exists).map((item) => item.image.uid),
  )
  const handleTools = () => {
    if (!payload) return
    const bytes = Uint8Array.from(atob(payload.zip_base64), (char) =>
      char.charCodeAt(0),
    )
    const file = new File([bytes], payload.filename, {
      type: 'application/zip',
    })
    if (admin) register(file)
    else downloadBlob(file, file.name)
  }
  return (
    <section className='space-y-3 rounded-xl border border-warning/30 p-4'>
      <Alert variant='warning'>
        <ShieldAlertIcon />
        <AlertTitle>
          {t('thirdParty', {
            tools: tools.length,
            images: images.size,
            existing: existing.size,
          })}
        </AlertTitle>
        <AlertDescription>
          {t(admin ? 'adminHint' : 'memberHint')}
        </AlertDescription>
      </Alert>
      {tools.map(({ tool, image, image_exists }) => (
        <Collapsible key={tool.uid}>
          <CollapsibleTrigger className='flex w-full items-center gap-2 text-left aria-expanded:[&>svg]:rotate-180'>
            <span className='flex-1 break-all font-medium'>{tool.name}</span>
            <Badge
              variant='outline'
              className={
                image_exists
                  ? 'text-muted-foreground'
                  : 'border-warning/30 bg-warning/10 text-warning'
              }
            >
              {t(image_exists ? 'existingImage' : 'thirdPartyImage')}
            </Badge>
            <ChevronDownIcon className='size-4' />
          </CollapsibleTrigger>
          <CollapsibleContent className='mt-2 space-y-2 break-all rounded-lg bg-muted/50 p-3'>
            <p>{tool.description}</p>
            <div className='text-xs text-muted-foreground'>
              <code>{tool.uid}</code> ·{' '}
              {tc(
                tool.tool_type === ToolType.DOCKER
                  ? 'docker'
                  : 'dockerPassthrough',
              )}
            </div>
            <code className='block'>{formatImageTag(image)}</code>
            <code className='block text-xs text-muted-foreground'>
              {image.uid}
            </code>
            <h4 className='font-medium'>{tc('commandTemplate')}</h4>
            <pre className='whitespace-pre-wrap font-mono text-xs'>
              {tool.command_template}
            </pre>
            <h4 className='font-medium'>{t('paramsMounts')}</h4>
            <pre className='max-h-60 overflow-auto whitespace-pre-wrap font-mono text-xs'>
              {JSON.stringify(
                {
                  dynamic_params: tool.dynamic_params,
                  immutable_static_params: tool.immutable_static_params,
                  modifiable_static_params: tool.modifiable_static_params,
                  file_mounts: tool.file_mounts,
                },
                null,
                2,
              )}
            </pre>
          </CollapsibleContent>
        </Collapsible>
      ))}
      <Label className='leading-5'>
        <Checkbox
          checked={checked}
          onCheckedChange={(v) => setChecked(v === true)}
          disabled={pending}
        />
        {t('reviewed')}
      </Label>
      <Button
        variant='outline'
        className='h-auto max-w-full whitespace-normal py-2'
        disabled={!checked || !payload || pending}
        onClick={handleTools}
      >
        {t(pending ? 'registering' : admin ? 'register' : 'handoff')}
      </Button>
    </section>
  )
}
