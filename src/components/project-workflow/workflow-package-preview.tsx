import { cn } from 'cn'
import {
  AlertCircleIcon,
  ArrowRightIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  ChevronRightIcon,
  DownloadIcon,
  PackageIcon,
  PackagePlusIcon,
  ShieldAlertIcon,
} from 'lucide-react'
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
import { ExecutionScope, type WorkflowDefinition } from '@/types/workflow'
import type { ImportReview } from '@/types/workflow-package'
import { PackageWarnings } from './workflow-package-notices'

function stripHandlePrefix(
  nodeId: string,
  handle: string | null | undefined,
): string {
  if (!handle) return '—'
  const outPrefix = `${nodeId}-out-`
  if (handle.startsWith(outPrefix)) return handle.slice(outPrefix.length)
  const inPrefix = `${nodeId}-in-`
  if (handle.startsWith(inPrefix)) return handle.slice(inPrefix.length)
  return handle
}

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
    <div className='space-y-3 text-xs'>
      <div className='grid gap-2 sm:grid-cols-2'>
        {graph.nodes.map((node) => {
          const uid = node.type === 'tool' ? String(node.data.tool_uid) : ''
          const ports = review.tool_ports[uid]
          const nested = node.type === 'subgraph' || node.type === 'foreach'
          const label = names.get(uid) ?? String(node.data.name ?? node.type)

          return (
            <div
              key={node.id}
              className='min-w-0 space-y-2 rounded-lg border bg-background p-3'
            >
              <div className='flex items-center gap-2'>
                <span className='inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-muted font-mono text-[11px] font-medium tabular-nums text-muted-foreground'>
                  {numbers.get(node.id)}
                </span>
                <span
                  className='min-w-0 flex-1 truncate font-medium'
                  title={label}
                >
                  {label}
                </span>
                {node.type && node.type !== 'tool' && (
                  <Badge
                    variant='outline'
                    className='shrink-0 px-1.5 py-0 text-[10px]'
                  >
                    {node.type}
                  </Badge>
                )}
              </div>

              {uid && (
                <code
                  className='block truncate font-mono text-[11px] text-muted-foreground'
                  title={uid}
                >
                  {uid}
                </code>
              )}

              {ports && (
                <div className='space-y-1.5 pt-0.5 text-[11px]'>
                  {ports.input_handles.length > 0 && (
                    <div className='flex flex-wrap items-center gap-1'>
                      <span className='shrink-0 text-muted-foreground'>
                        {t('portsIn')}
                      </span>
                      {ports.input_handles.map((handle) => (
                        <span
                          key={handle.id ?? handle.name}
                          className='rounded bg-muted px-1.5 py-0.5 font-mono text-foreground'
                        >
                          {handle.name}
                        </span>
                      ))}
                    </div>
                  )}
                  {ports.output_handles.length > 0 && (
                    <div className='flex flex-wrap items-center gap-1'>
                      <span className='shrink-0 text-muted-foreground'>
                        {t('portsOut')}
                      </span>
                      {ports.output_handles.map((handle) => (
                        <span
                          key={handle.id ?? handle.name}
                          className='rounded bg-primary/10 px-1.5 py-0.5 font-mono text-primary'
                        >
                          {handle.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {nested && (
                <Collapsible className='pt-1'>
                  <CollapsibleTrigger className='inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline aria-expanded:[&>svg]:rotate-90'>
                    <ChevronRightIcon className='size-3.5 transition-transform' />
                    {t('nested')}
                  </CollapsibleTrigger>
                  <CollapsibleContent className='mt-2 border-l-2 border-primary/20 pl-3'>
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

      {graph.edges.length > 0 && (
        <Collapsible>
          <CollapsibleTrigger className='inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground aria-expanded:[&>svg]:rotate-90'>
            <ChevronRightIcon className='size-3.5 transition-transform' />
            <span className='tabular-nums'>
              {t('edgesTitle', { count: graph.edges.length })}
            </span>
          </CollapsibleTrigger>
          <CollapsibleContent className='mt-2 space-y-1 rounded-lg border bg-background p-2.5'>
            {graph.edges.map((edge) => (
              <div
                key={edge.id}
                className='flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-muted-foreground'
              >
                <span className='rounded bg-muted px-1.5 py-0.5 text-foreground tabular-nums'>
                  #{numbers.get(edge.source)} ·{' '}
                  {stripHandlePrefix(edge.source, edge.sourceHandle)}
                </span>
                <ArrowRightIcon className='size-3 shrink-0' />
                <span className='rounded bg-muted px-1.5 py-0.5 text-foreground tabular-nums'>
                  #{numbers.get(edge.target)} ·{' '}
                  {stripHandlePrefix(edge.target, edge.targetHandle)}
                </span>
              </div>
            ))}
          </CollapsibleContent>
        </Collapsible>
      )}
    </div>
  )
}

export function WorkflowPackagePreview({
  review,
  ready,
}: {
  review: ImportReview
  ready?: boolean
}) {
  const t = useTranslations('WorkflowPackage')
  const tw = useTranslations('Project.workflow')

  return (
    <div className='space-y-4'>
      <section className='space-y-4 rounded-xl border bg-card p-4 shadow-xs'>
        <div className='flex flex-wrap items-start justify-between gap-3'>
          <div className='flex min-w-0 flex-1 items-start gap-3'>
            <div className='flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary'>
              <PackageIcon className='size-4' />
            </div>
            <div className='min-w-0 flex-1 space-y-1'>
              <h3
                className='truncate text-base font-semibold leading-snug'
                title={review.project.name}
              >
                {review.project.name}
              </h3>
              {review.project.description && (
                <p className='break-words text-xs leading-relaxed text-muted-foreground'>
                  {review.project.description}
                </p>
              )}
            </div>
          </div>

          <div className='flex shrink-0 flex-wrap items-center gap-2'>
            {ready !== undefined && (
              <Badge
                variant='outline'
                className={cn(
                  'gap-1',
                  ready
                    ? 'border-success/30 bg-success/10 text-success'
                    : 'border-warning/30 bg-warning/10 text-warning',
                )}
              >
                {ready ? (
                  <CheckCircle2Icon className='size-3.5' />
                ) : (
                  <AlertCircleIcon className='size-3.5' />
                )}
                {t(ready ? 'readyToImport' : 'pendingReview')}
              </Badge>
            )}
            <Badge variant='secondary' className='tabular-nums'>
              {t('reused', { count: review.reused_tools.length })}
            </Badge>
          </div>
        </div>

        <div className='space-y-2 border-t pt-3.5'>
          <h4 className='text-xs font-medium text-muted-foreground tabular-nums'>
            {t('order', { count: review.workflows.length })}
          </h4>
          <div className='divide-y overflow-hidden rounded-lg border bg-background'>
            {review.workflows.map(
              (
                { uid, name, workflow, description, execution_scope },
                index,
              ) => (
                <Collapsible key={uid}>
                  <CollapsibleTrigger className='flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left transition-colors hover:bg-muted/40 aria-expanded:[&>svg]:rotate-180'>
                    <span className='inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium tabular-nums text-primary'>
                      {index + 1}
                    </span>
                    <span
                      className='min-w-0 flex-1 truncate text-sm font-medium'
                      title={name}
                    >
                      {name}
                    </span>
                    <Badge
                      variant='outline'
                      className='hidden shrink-0 text-[11px] sm:inline-flex'
                    >
                      {tw(
                        execution_scope === ExecutionScope.PROJECT_LEVEL
                          ? 'projectLevel'
                          : 'sampleLevel',
                      )}
                    </Badge>
                    <span className='shrink-0 text-xs tabular-nums text-muted-foreground'>
                      {t('graph', {
                        nodes: workflow.nodes.length,
                        edges: workflow.edges.length,
                      })}
                    </span>
                    <ChevronDownIcon className='size-4 shrink-0 text-muted-foreground transition-transform' />
                  </CollapsibleTrigger>
                  <CollapsibleContent className='space-y-3 border-t bg-muted/25 p-3.5'>
                    {description && (
                      <p className='break-words text-xs leading-relaxed text-muted-foreground'>
                        {description}
                      </p>
                    )}
                    <GraphPreview graph={workflow} review={review} />
                  </CollapsibleContent>
                </Collapsible>
              ),
            )}
          </div>
        </div>
      </section>

      <PackageWarnings warnings={review.warnings} />

      {review.missing_prebuilt_tools.length > 0 && (
        <Alert variant='destructive'>
          <ShieldAlertIcon />
          <AlertTitle>{t('missingOfficial')}</AlertTitle>
          <AlertDescription>
            <ul className='mt-1 space-y-1'>
              {review.missing_prebuilt_tools.map((tool) => (
                <li
                  key={tool.uid}
                  className='flex flex-wrap items-center gap-1.5'
                >
                  <span className='font-medium'>{tool.name}</span>
                  <code className='rounded bg-destructive/10 px-1.5 py-0.5 font-mono text-[11px]'>
                    {tool.uid}
                  </code>
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}
    </div>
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
    <section className='space-y-4 rounded-xl border border-warning/30 bg-warning/5 p-4'>
      <Alert variant='warning' className='bg-background/80'>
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

      <div className='space-y-2'>
        {tools.map(({ tool, image, image_exists }) => (
          <Collapsible
            key={tool.uid}
            className='overflow-hidden rounded-lg border bg-background'
          >
            <CollapsibleTrigger className='flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left transition-colors hover:bg-muted/40 aria-expanded:[&>svg]:rotate-180'>
              <span
                className='min-w-0 flex-1 truncate text-sm font-medium'
                title={tool.name}
              >
                {tool.name}
              </span>
              <Badge
                variant='secondary'
                className='hidden shrink-0 text-[11px] sm:inline-flex'
              >
                {tc(
                  tool.tool_type === ToolType.DOCKER
                    ? 'docker'
                    : 'dockerPassthrough',
                )}
              </Badge>
              <Badge
                variant='outline'
                className={cn(
                  'shrink-0',
                  image_exists
                    ? 'text-muted-foreground'
                    : 'border-warning/30 bg-warning/10 text-warning',
                )}
              >
                {t(image_exists ? 'existingImage' : 'thirdPartyImage')}
              </Badge>
              <ChevronDownIcon className='size-4 shrink-0 text-muted-foreground transition-transform' />
            </CollapsibleTrigger>

            <CollapsibleContent className='space-y-3 border-t bg-muted/20 p-3.5 text-xs'>
              {tool.description && (
                <p className='break-words leading-relaxed text-foreground'>
                  {tool.description}
                </p>
              )}

              <div className='grid gap-2 rounded-lg border bg-background p-3 sm:grid-cols-2'>
                <div className='min-w-0 space-y-1'>
                  <span className='text-[11px] font-medium text-muted-foreground'>
                    {t('imageSource')}
                  </span>
                  <code className='block break-all font-mono text-xs text-foreground'>
                    {formatImageTag(image)}
                  </code>
                  <code className='block truncate font-mono text-[11px] text-muted-foreground'>
                    {image.uid}
                  </code>
                </div>
                <div className='min-w-0 space-y-1'>
                  <span className='text-[11px] font-medium text-muted-foreground'>
                    UID
                  </span>
                  <code className='block break-all font-mono text-xs text-muted-foreground'>
                    {tool.uid}
                  </code>
                </div>
              </div>

              <div className='space-y-1.5'>
                <h4 className='text-xs font-medium text-muted-foreground'>
                  {tc('commandTemplate')}
                </h4>
                <pre className='overflow-x-auto whitespace-pre-wrap rounded-lg border bg-background p-3 font-mono text-xs leading-relaxed'>
                  {tool.command_template}
                </pre>
              </div>

              {tool.file_mounts.length > 0 && (
                <div className='space-y-1.5'>
                  <h4 className='text-xs font-medium text-muted-foreground tabular-nums'>
                    {t('mountsSummary', { count: tool.file_mounts.length })}
                  </h4>
                  <div className='divide-y overflow-hidden rounded-lg border bg-background'>
                    {tool.file_mounts.map((mount) => (
                      <div
                        key={`${mount.file_type}-${mount.name}-${mount.file_path}`}
                        className='flex flex-wrap items-center gap-2 px-3 py-2'
                      >
                        <Badge
                          variant={
                            mount.file_type === 'INPUT'
                              ? 'secondary'
                              : 'outline'
                          }
                          className='px-1.5 py-0 font-mono text-[10px]'
                        >
                          {mount.file_type}
                        </Badge>
                        <span className='font-medium'>{mount.name}</span>
                        <code className='min-w-0 flex-1 break-all font-mono text-[11px] text-muted-foreground'>
                          {mount.file_path}
                        </code>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <Collapsible>
                <CollapsibleTrigger className='inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground aria-expanded:[&>svg]:rotate-90'>
                  <ChevronRightIcon className='size-3.5 transition-transform' />
                  {t('rawParams')}
                </CollapsibleTrigger>
                <CollapsibleContent className='mt-2'>
                  <pre className='max-h-60 overflow-auto whitespace-pre-wrap rounded-lg border bg-background p-3 font-mono text-[11px]'>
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
            </CollapsibleContent>
          </Collapsible>
        ))}
      </div>

      <div className='flex flex-col gap-3 border-t border-warning/20 pt-3 sm:flex-row sm:items-center sm:justify-between'>
        <Label className='cursor-pointer items-start gap-2.5 leading-5'>
          <Checkbox
            className='mt-0.5'
            checked={checked}
            onCheckedChange={(v) => setChecked(v === true)}
            disabled={pending}
          />
          <span className='text-sm font-normal'>{t('reviewed')}</span>
        </Label>
        <Button
          variant='outline'
          className='shrink-0 bg-background'
          disabled={!checked || !payload || pending}
          onClick={handleTools}
        >
          {admin ? (
            <PackagePlusIcon className='size-4' />
          ) : (
            <DownloadIcon className='size-4' />
          )}
          {t(pending ? 'registering' : admin ? 'register' : 'handoff')}
        </Button>
      </div>
    </section>
  )
}
