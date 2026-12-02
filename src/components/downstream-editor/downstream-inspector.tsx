'use client'

import { python } from '@codemirror/lang-python'
import CodeMirror from '@uiw/react-codemirror'
import { cn } from 'cn'
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  Code2Icon,
  Loader2Icon,
  SaveIcon,
  TerminalIcon,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { parseDownstreamSignature } from '@/app/actions/downstream'
import { useReadOnly } from '@/components/node-editor/read-only-context'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useDownstreamNodeLog, useDownstreamRuns } from '@/hooks/use-downstream'
import { statusToneClasses } from '@/lib/status'
import type {
  DownstreamNode,
  DownstreamNodePatch,
  ParseSignatureResponse,
} from '@/types/downstream'

function DownstreamInspectorInner({
  projectId,
  wfUid,
  node,
  onPatchNodeAction,
}: {
  projectId: string
  wfUid: string
  node: DownstreamNode
  onPatchNodeAction: (
    nodeId: string,
    patch: DownstreamNodePatch,
  ) => Promise<void>
}) {
  const t = useTranslations('Downstream.inspector')
  const isReadOnly = useReadOnly()
  const { data: runs = [] } = useDownstreamRuns(projectId, wfUid)

  const [codeDraft, setCodeDraft] = useState(node.code ?? '')
  const [labelDraft, setLabelDraft] = useState(node.label ?? '')
  const [outputDraft, setOutputDraft] = useState(node.output ?? '')
  const [saving, setSaving] = useState(false)
  const [parsedSignature, setParsedSignature] =
    useState<ParseSignatureResponse | null>(null)
  const [parsing, setParsing] = useState(false)
  const [selectedRunUid, setSelectedRunUid] = useState<string>('')

  const effectiveRunUid = selectedRunUid || runs[0]?.uid || ''
  const { data: nodeLog, isLoading: logLoading } = useDownstreamNodeLog(
    projectId,
    wfUid,
    effectiveRunUid || null,
    node.id,
  )

  const isFunctionNode =
    node.type !== 'ds_sample_collection' && node.type !== 'ds_project_file'

  useEffect(() => {
    if (!isFunctionNode) return undefined
    const controller = new AbortController()
    const timer = setTimeout(() => {
      setParsing(true)
      parseDownstreamSignature(
        projectId,
        node.type,
        codeDraft,
        controller.signal,
      )
        .then((res) => {
          if (!controller.signal.aborted) {
            setParsedSignature(res)
            setParsing(false)
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) setParsing(false)
        })
    }, 350)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [projectId, node.type, isFunctionNode, codeDraft])

  const extensions = useMemo(() => [python()], [])

  const isDirty =
    labelDraft !== (node.label ?? '') ||
    (isFunctionNode && codeDraft !== (node.code ?? '')) ||
    (node.type === 'ds_plot' && outputDraft !== (node.output ?? ''))

  const effectiveHandles = parsedSignature
    ? parsedSignature.input_handles
    : node.input_handles
  const effectiveOutputs = parsedSignature
    ? parsedSignature.output_handles
    : node.output_handles
  const effectiveParams = parsedSignature
    ? parsedSignature.params
    : node.params_spec
  const effectiveDiagnostics = parsedSignature
    ? parsedSignature.diagnostics
    : node.diagnostics

  const handleSave = async () => {
    if (isReadOnly || !isDirty) return
    setSaving(true)
    try {
      const patch: DownstreamNodePatch = {
        label: labelDraft.trim() || null,
      }
      if (isFunctionNode) patch.code = codeDraft
      if (node.type === 'ds_plot') {
        patch.output = outputDraft.trim() || null
      }
      await onPatchNodeAction(node.id, patch)
      toast.success(t('saveSuccess'))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('saveFailed'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className='flex h-full min-h-0 flex-col bg-background'>
      <div className='flex shrink-0 items-center justify-between gap-2 border-b px-4 py-3'>
        <div className='min-w-0'>
          <p className='truncate font-semibold text-sm'>
            {node.label || node.id}
          </p>
          <p className='truncate font-mono text-xs text-muted-foreground'>
            {isFunctionNode ? `src/${node.id}.py` : node.id}
          </p>
        </div>
        <Button
          type='button'
          size='sm'
          disabled={isReadOnly || !isDirty || saving}
          onClick={() => void handleSave()}
        >
          {saving ? <Loader2Icon className='animate-spin' /> : <SaveIcon />}
          {t('save')}
        </Button>
      </div>

      <Tabs
        defaultValue={isFunctionNode ? 'code' : 'logs'}
        className='flex min-h-0 flex-1 flex-col'
      >
        <TabsList className='mx-4 mt-3 grid w-auto grid-cols-2'>
          <TabsTrigger value='code' disabled={!isFunctionNode}>
            <Code2Icon className='size-3.5' />
            {t('codeTab')}
          </TabsTrigger>
          <TabsTrigger value='logs'>
            <TerminalIcon className='size-3.5' />
            {t('logsTab')}
          </TabsTrigger>
        </TabsList>

        <TabsContent
          value='code'
          className='mt-3 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-4'
        >
          <div className='grid gap-3'>
            <div className='space-y-1'>
              <Label htmlFor='ds-node-label' className='text-xs'>
                {t('labelField')}
              </Label>
              <Input
                id='ds-node-label'
                value={labelDraft}
                disabled={isReadOnly}
                onChange={(event) => setLabelDraft(event.target.value)}
                className='h-8 text-xs'
              />
            </div>

            {node.type === 'ds_plot' && (
              <div className='space-y-1'>
                <Label htmlFor='ds-node-output' className='text-xs'>
                  {t('outputPathField')}
                </Label>
                <Input
                  id='ds-node-output'
                  value={outputDraft}
                  disabled={isReadOnly}
                  onChange={(event) => setOutputDraft(event.target.value)}
                  placeholder='outputs/chart.png'
                  className='h-8 font-mono text-xs'
                />
              </div>
            )}
          </div>

          <div className='flex min-h-64 flex-1 flex-col overflow-hidden rounded-lg border'>
            <CodeMirror
              value={codeDraft}
              height='100%'
              theme='light'
              readOnly={isReadOnly}
              extensions={extensions}
              onChange={(val) => setCodeDraft(val)}
              className='min-h-64 flex-1 overflow-auto text-xs'
            />
          </div>

          {/* Live AST Signature feedback */}
          <div className='space-y-2 rounded-lg border bg-muted/20 p-3 text-xs'>
            <div className='flex items-center justify-between'>
              <span className='font-medium'>{t('astSignature')}</span>
              {parsing ? (
                <Loader2Icon className='size-3.5 animate-spin text-muted-foreground' />
              ) : (
                <Badge
                  variant='outline'
                  className={
                    effectiveDiagnostics.some((d) => d.level === 'error')
                      ? statusToneClasses.danger.badge
                      : statusToneClasses.success.badge
                  }
                >
                  <CheckCircle2Icon className='size-3' />
                  {effectiveDiagnostics.some((d) => d.level === 'error')
                    ? t('signatureInvalid')
                    : t('signatureValid')}
                </Badge>
              )}
            </div>

            <div className='flex flex-wrap gap-1.5'>
              {effectiveHandles.map((h) => (
                <Badge
                  key={`in-${h.name}`}
                  variant='secondary'
                  className='font-mono text-[11px] font-normal'
                >
                  in:{h.name} ({h.kind})
                </Badge>
              ))}
              {effectiveOutputs.map((h) => (
                <Badge
                  key={`out-${h.name}`}
                  variant='secondary'
                  className='font-mono text-[11px] font-normal'
                >
                  out:{h.name} ({h.kind})
                </Badge>
              ))}
              {effectiveParams.map((p) => (
                <Badge
                  key={`param-${p.name}`}
                  variant='outline'
                  className='font-mono text-[11px] font-normal'
                >
                  {p.name}: {p.kind}
                </Badge>
              ))}
            </div>

            {effectiveDiagnostics.map((diag, idx) => (
              <div
                key={`${diag.code}-${diag.line ?? idx}`}
                className={cn(
                  'flex items-start gap-1.5 rounded border px-2 py-1 text-[11px]',
                  diag.level === 'error'
                    ? statusToneClasses.danger.badge
                    : statusToneClasses.warning.badge,
                )}
              >
                <AlertCircleIcon className='mt-0.5 size-3.5 shrink-0' />
                <span>{diag.message}</span>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent
          value='logs'
          className='mt-3 flex min-h-0 flex-1 flex-col gap-3 overflow-hidden px-4 pb-4'
        >
          <Select
            value={effectiveRunUid}
            onValueChange={setSelectedRunUid}
            disabled={runs.length === 0}
          >
            <SelectTrigger size='sm' className='h-8 w-full font-mono text-xs'>
              <SelectValue placeholder={t('noRuns')} />
            </SelectTrigger>
            <SelectContent>
              {runs.map((run) => (
                <SelectItem
                  key={run.uid}
                  value={run.uid}
                  className='font-mono text-xs'
                >
                  {run.uid.slice(0, 8)} · {run.status} ({run.trigger_mode})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className='min-h-0 flex-1 overflow-auto rounded-lg border bg-muted/30 p-3'>
            {logLoading ? (
              <div className='flex items-center gap-2 text-xs text-muted-foreground'>
                <Loader2Icon className='size-3.5 animate-spin' />
                <span>{t('loadingLog')}</span>
              </div>
            ) : nodeLog?.content ? (
              <pre className='font-mono text-xs whitespace-pre-wrap'>
                {nodeLog.content}
              </pre>
            ) : (
              <p className='text-xs text-muted-foreground'>{t('emptyLog')}</p>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}

export function DownstreamInspector({
  projectId,
  wfUid,
  node,
  revision,
  onPatchNodeAction,
}: {
  projectId: string
  wfUid: string
  node: DownstreamNode | null
  revision: string
  onPatchNodeAction: (
    nodeId: string,
    patch: DownstreamNodePatch,
  ) => Promise<void>
}) {
  const t = useTranslations('Downstream.inspector')

  if (!node) {
    return (
      <div className='flex h-full items-center justify-center p-6 text-center text-sm text-muted-foreground'>
        {t('selectNodeHint')}
      </div>
    )
  }

  return (
    <DownstreamInspectorInner
      key={`${node.id}:${revision}`}
      projectId={projectId}
      wfUid={wfUid}
      node={node}
      onPatchNodeAction={onPatchNodeAction}
    />
  )
}
