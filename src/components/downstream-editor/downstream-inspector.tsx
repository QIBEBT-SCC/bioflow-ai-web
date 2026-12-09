'use client'

import { python } from '@codemirror/lang-python'
import CodeMirror from '@uiw/react-codemirror'
import { cn } from 'cn'
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  Loader2Icon,
  PanelRightCloseIcon,
  SaveIcon,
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
import { statusToneClasses } from '@/lib/status'
import type {
  DownstreamNode,
  DownstreamNodePatch,
  ParseSignatureResponse,
} from '@/types/downstream'

function DownstreamInspectorInner({
  projectId,
  node,
  onPatchNodeAction,
  onClose,
}: {
  projectId: string
  node: DownstreamNode
  onPatchNodeAction: (
    nodeId: string,
    patch: DownstreamNodePatch,
  ) => Promise<void>
  onClose?: () => void
}) {
  const t = useTranslations('Downstream.inspector')
  const isReadOnly = useReadOnly()

  const [codeDraft, setCodeDraft] = useState(node.code ?? '')
  const [labelDraft, setLabelDraft] = useState(node.label ?? '')
  const [outputDraft, setOutputDraft] = useState(node.output ?? '')
  const [saving, setSaving] = useState(false)
  const [parsedSignature, setParsedSignature] =
    useState<ParseSignatureResponse | null>(null)
  const [parsing, setParsing] = useState(false)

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
      <div className='flex shrink-0 items-center justify-between gap-2 border-b px-3.5 py-2.5'>
        <div className='min-w-0'>
          <p className='truncate font-semibold text-sm'>
            {node.label || node.id}
          </p>
          <p className='truncate font-mono text-xs text-muted-foreground'>
            {isFunctionNode ? `src/${node.id}.py` : node.id}
          </p>
        </div>
        <div className='flex shrink-0 items-center gap-1'>
          <Button
            type='button'
            size='sm'
            disabled={isReadOnly || !isDirty || saving}
            onClick={() => void handleSave()}
          >
            {saving ? <Loader2Icon className='animate-spin' /> : <SaveIcon />}
            {t('save')}
          </Button>
          {onClose && (
            <Button
              type='button'
              variant='ghost'
              size='icon'
              className='size-7 text-muted-foreground hover:text-foreground'
              aria-label={t('closePanel')}
              onClick={onClose}
            >
              <PanelRightCloseIcon className='size-4' />
            </Button>
          )}
        </div>
      </div>

      <div className='flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4'>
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

        {isFunctionNode ? (
          <>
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
          </>
        ) : (
          <p className='rounded-lg border border-dashed p-4 text-xs text-muted-foreground'>
            {t('entryNodeHint')}
          </p>
        )}
      </div>
    </div>
  )
}

export function DownstreamInspector({
  projectId,
  node,
  revision,
  onPatchNodeAction,
  onClose,
}: {
  projectId: string
  node: DownstreamNode | null
  revision: string
  onPatchNodeAction: (
    nodeId: string,
    patch: DownstreamNodePatch,
  ) => Promise<void>
  onClose?: () => void
}) {
  const t = useTranslations('Downstream.inspector')

  return (
    <aside
      className='flex h-full w-88 shrink-0 flex-col border-l bg-background lg:w-96'
      aria-label={t('title')}
    >
      {!node ? (
        <>
          <div className='flex shrink-0 items-center justify-between gap-2 border-b px-3.5 py-2.5'>
            <h2 className='text-sm font-semibold'>{t('title')}</h2>
            {onClose && (
              <Button
                type='button'
                variant='ghost'
                size='icon'
                className='size-7 text-muted-foreground hover:text-foreground'
                aria-label={t('closePanel')}
                onClick={onClose}
              >
                <PanelRightCloseIcon className='size-4' />
              </Button>
            )}
          </div>
          <div className='flex flex-1 items-center justify-center p-6 text-center text-sm text-muted-foreground'>
            {t('selectNodeHint')}
          </div>
        </>
      ) : (
        <DownstreamInspectorInner
          key={`${node.id}:${revision}`}
          projectId={projectId}
          node={node}
          onPatchNodeAction={onPatchNodeAction}
          onClose={onClose}
        />
      )}
    </aside>
  )
}
