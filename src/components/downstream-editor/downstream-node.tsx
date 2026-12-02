'use client'

import {
  Handle,
  type Node,
  type NodeProps,
  Position,
  useUpdateNodeInternals,
} from '@xyflow/react'
import { cn } from 'cn'
import {
  AlertCircleIcon,
  BarChart3Icon,
  Code2Icon,
  Columns3Icon,
  DownloadIcon,
  ExpandIcon,
  FileInputIcon,
  FileOutputIcon,
  FolderKanbanIcon,
  Loader2Icon,
  PlayIcon,
  RotateCcwIcon,
  Table2Icon,
  Trash2Icon,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { memo, useEffect, useState } from 'react'
import { getDownstreamNodeArtifactUrl } from '@/app/actions/downstream'
import { useReadOnly } from '@/components/node-editor/read-only-context'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { type StatusTone, statusToneClasses } from '@/lib/status'
import type {
  AvailableInputsResponse,
  DownstreamFreshness,
  DownstreamNode,
  DownstreamNodePatch,
  DownstreamNodeRunStatus,
  DownstreamNodeType,
  DownstreamParamSpec,
} from '@/types/downstream'

export interface UpstreamColumnOption {
  name: string
  dtype: string
}

export interface DownstreamFlowNodeData extends Record<string, unknown> {
  projectId: string
  wfUid: string
  cacheKey: string
  node: DownstreamNode
  liveStatus?: DownstreamNodeRunStatus
  availableInputs?: AvailableInputsResponse
  upstreamColumns: UpstreamColumnOption[]
  onPatchNode: (nodeId: string, patch: DownstreamNodePatch) => Promise<void>
  onRunNode: (nodeId: string, mode: 'single_node' | 'from_node') => void
  onDeleteNode: (nodeId: string) => void
  onOpenTable: (node: DownstreamNode) => void
  onOpenImage: (node: DownstreamNode) => void
  onOpenInspector: (nodeId: string) => void
  onOpenOutputs: () => void
}

export type DownstreamFlowNode = Node<DownstreamFlowNodeData, 'downstreamNode'>

const NODE_TYPE_ICONS: Record<DownstreamNodeType, typeof Table2Icon> = {
  ds_sample_collection: FolderKanbanIcon,
  ds_project_file: FileInputIcon,
  ds_transform: Table2Icon,
  ds_plot: BarChart3Icon,
  ds_export: FileOutputIcon,
  ds_code: Code2Icon,
}

function resolveBadgeAppearance(
  freshness: DownstreamFreshness,
  liveStatus: DownstreamNodeRunStatus | undefined,
): { tone: StatusTone; key: string; spinning: boolean } {
  if (liveStatus === 'running') {
    return { tone: 'info', key: 'live.running', spinning: true }
  }
  if (liveStatus === 'failed') {
    return { tone: 'danger', key: 'freshness.failed', spinning: false }
  }
  if (liveStatus === 'cancelled') {
    return { tone: 'warning', key: 'live.cancelled', spinning: false }
  }
  if (liveStatus === 'succeeded' || liveStatus === 'cached') {
    return { tone: 'success', key: 'freshness.fresh', spinning: false }
  }
  const map: Record<DownstreamFreshness, StatusTone> = {
    fresh: 'success',
    stale: 'warning',
    missing: 'neutral',
    failed: 'danger',
  }
  return {
    tone: map[freshness],
    key: `freshness.${freshness}`,
    spinning: false,
  }
}

function valuesEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (a === undefined || b === undefined) return false
  return String(a) === String(b)
}

function ParamControl({
  spec,
  value,
  isOverridden,
  disabled,
  upstreamColumns,
  onCommit,
  onReset,
}: {
  spec: DownstreamParamSpec
  value: unknown
  isOverridden: boolean
  disabled: boolean
  upstreamColumns: UpstreamColumnOption[]
  onCommit: (next: unknown) => void
  onReset: () => void
}) {
  const t = useTranslations('Downstream.node')
  const effectiveValue = value !== undefined ? value : spec.default
  const [draftText, setDraftText] = useState(
    effectiveValue !== undefined && effectiveValue !== null
      ? String(effectiveValue)
      : '',
  )
  const [colPickerOpen, setColPickerOpen] = useState(false)

  const commitText = () => {
    if (disabled) return
    if (spec.kind === 'int') {
      const parsed = Number.parseInt(draftText, 10)
      if (!Number.isNaN(parsed) && parsed !== effectiveValue) onCommit(parsed)
      return
    }
    if (spec.kind === 'float') {
      const parsed = Number.parseFloat(draftText)
      if (!Number.isNaN(parsed) && parsed !== effectiveValue) onCommit(parsed)
      return
    }
    if (draftText !== String(effectiveValue ?? '')) {
      onCommit(draftText)
    }
  }

  return (
    <div className='nodrag space-y-1'>
      <div className='flex items-center justify-between gap-1.5'>
        <Label className='truncate font-mono text-[11px] text-foreground'>
          {spec.name}
          {spec.required && value === undefined && spec.default === null && (
            <span className='ml-0.5 text-destructive'>*</span>
          )}
        </Label>
        {isOverridden && (
          <div className='flex items-center gap-1'>
            <Badge
              variant='outline'
              className={cn(
                'h-4 px-1 text-[10px]',
                statusToneClasses.info.badge,
              )}
            >
              {t('overridden')}
            </Badge>
            {!disabled && (
              <button
                type='button'
                onClick={onReset}
                className='rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground'
                title={t('resetDefault')}
                aria-label={t('resetDefault')}
              >
                <RotateCcwIcon className='size-3' />
              </button>
            )}
          </div>
        )}
      </div>

      {spec.kind === 'bool' ? (
        <div className='flex items-center justify-between rounded-md border bg-muted/20 px-2 py-1'>
          <span className='font-mono text-[11px] text-muted-foreground'>
            {effectiveValue ? 'true' : 'false'}
          </span>
          <Switch
            checked={Boolean(effectiveValue)}
            disabled={disabled}
            onCheckedChange={(checked) => onCommit(checked)}
          />
        </div>
      ) : spec.kind === 'select' && spec.options.length > 0 ? (
        <Select
          value={
            effectiveValue !== undefined && effectiveValue !== null
              ? String(effectiveValue)
              : ''
          }
          disabled={disabled}
          onValueChange={(selected) => {
            const matched = spec.options.find(
              (option) => String(option) === selected,
            )
            onCommit(matched !== undefined ? matched : selected)
          }}
        >
          <SelectTrigger size='sm' className='h-7 w-full font-mono text-xs'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {spec.options.map((option) => (
              <SelectItem
                key={String(option)}
                value={String(option)}
                className='font-mono text-xs'
              >
                {String(option)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <div className='flex items-center gap-1'>
          <Input
            type={
              spec.kind === 'int' || spec.kind === 'float' ? 'number' : 'text'
            }
            step={spec.kind === 'float' ? 'any' : undefined}
            value={draftText}
            disabled={disabled}
            onChange={(event) => setDraftText(event.target.value)}
            onBlur={commitText}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                commitText()
                event.currentTarget.blur()
              }
            }}
            className='h-7 min-w-0 flex-1 font-mono text-xs'
          />
          {spec.kind === 'str' && upstreamColumns.length > 0 && !disabled && (
            <Popover open={colPickerOpen} onOpenChange={setColPickerOpen}>
              <PopoverTrigger asChild>
                <Button
                  type='button'
                  variant='outline'
                  size='icon-xs'
                  title={t('pickColumn')}
                  aria-label={t('pickColumn')}
                  className='h-7 w-7 shrink-0'
                >
                  <Columns3Icon className='size-3.5' />
                </Button>
              </PopoverTrigger>
              <PopoverContent align='end' className='w-60 gap-2 p-2'>
                <p className='px-1 text-[11px] font-medium text-muted-foreground'>
                  {t('upstreamColumns')}
                </p>
                <div className='max-h-48 space-y-0.5 overflow-y-auto'>
                  {upstreamColumns.map((col) => (
                    <button
                      key={col.name}
                      type='button'
                      onClick={() => {
                        setDraftText(col.name)
                        onCommit(col.name)
                        setColPickerOpen(false)
                      }}
                      className='flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left text-xs hover:bg-muted'
                    >
                      <span className='truncate font-mono'>{col.name}</span>
                      <span className='shrink-0 font-mono text-[10px] text-muted-foreground'>
                        {col.dtype}
                      </span>
                    </button>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
          )}
        </div>
      )}
    </div>
  )
}

export const DownstreamFlowNodeCard = memo(function DownstreamFlowNodeCard({
  data,
  selected,
}: NodeProps<DownstreamFlowNode>) {
  const t = useTranslations('Downstream')
  const isReadOnly = useReadOnly()
  const updateNodeInternals = useUpdateNodeInternals()
  const {
    projectId,
    wfUid,
    cacheKey,
    node,
    liveStatus,
    availableInputs,
    upstreamColumns,
    onPatchNode,
    onRunNode,
    onDeleteNode,
    onOpenTable,
    onOpenImage,
    onOpenInspector,
    onOpenOutputs,
  } = data

  const handleSignatureKey = `${node.input_handles.map((h) => h.name).join(',')}|${node.output_handles.map((h) => h.name).join(',')}`
  useEffect(() => {
    if (handleSignatureKey.length >= 0) {
      updateNodeInternals(node.id)
    }
  }, [node.id, handleSignatureKey, updateNodeInternals])

  const Icon = NODE_TYPE_ICONS[node.type] ?? Code2Icon
  const statusInfo = resolveBadgeAppearance(node.freshness, liveStatus)
  const isRunning = liveStatus === 'running'
  const errorDiagnostics = node.diagnostics.filter((d) => d.level === 'error')

  const extraOutputs =
    node.artifact_summary &&
    typeof node.artifact_summary.extra_outputs === 'object' &&
    node.artifact_summary.extra_outputs !== null
      ? (node.artifact_summary.extra_outputs as { shape?: unknown })
      : null
  const shape = Array.isArray(extraOutputs?.shape)
    ? (extraOutputs.shape as number[])
    : null
  const plotOutputPath =
    typeof node.artifact_summary?.output_path === 'string'
      ? node.artifact_summary.output_path
      : node.output
  const exportOutputPath =
    typeof node.artifact_summary?.output_path === 'string'
      ? node.artifact_summary.output_path
      : null
  const isDirectoryExport =
    node.type === 'ds_code' ||
    !exportOutputPath ||
    exportOutputPath === 'outputs' ||
    exportOutputPath.endsWith('/')

  const handleParamCommit = async (paramName: string, nextValue: unknown) => {
    const nextParams = { ...node.params, [paramName]: nextValue }
    await onPatchNode(node.id, { params: nextParams })
  }

  const handleParamReset = async (paramName: string) => {
    const nextParams = { ...node.params }
    delete nextParams[paramName]
    await onPatchNode(node.id, { params: nextParams })
  }

  return (
    <div
      className={cn(
        'relative w-80 rounded-xl border bg-card text-card-foreground shadow-sm transition-shadow',
        selected && 'border-primary ring-1 ring-primary shadow-md',
      )}
    >
      {/* Header */}
      <div className='flex items-start justify-between gap-2 border-b bg-muted/30 px-3 py-2.5 rounded-t-xl'>
        <div className='flex min-w-0 items-center gap-2'>
          <div className='flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary'>
            <Icon className='size-4' />
          </div>
          <div className='min-w-0'>
            <p className='truncate text-sm font-semibold leading-tight'>
              {node.label || node.id}
            </p>
            <p className='truncate font-mono text-[11px] text-muted-foreground'>
              {node.id} · {t(`nodeTypes.${node.type}`)}
            </p>
          </div>
        </div>

        <div className='nodrag flex shrink-0 items-center gap-1'>
          <Badge
            variant='outline'
            className={cn(
              'h-5 gap-1 px-1.5 text-[10px]',
              statusToneClasses[statusInfo.tone].badge,
            )}
          >
            {statusInfo.spinning && (
              <Loader2Icon className='size-2.5 animate-spin' />
            )}
            {t(statusInfo.key)}
          </Badge>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type='button'
                variant='ghost'
                size='icon-xs'
                disabled={isReadOnly || isRunning}
                title={t('node.runActions')}
                aria-label={t('node.runActions')}
              >
                <PlayIcon className='size-3.5' />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align='end'>
              <DropdownMenuItem
                disabled={isReadOnly || isRunning}
                onClick={() => onRunNode(node.id, 'single_node')}
              >
                <PlayIcon />
                {t('node.runSingle')}
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={isReadOnly || isRunning}
                onClick={() => onRunNode(node.id, 'from_node')}
              >
                <PlayIcon />
                {t('node.runFromHere')}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => onOpenInspector(node.id)}>
                <Code2Icon />
                {t('node.inspectCodeLog')}
              </DropdownMenuItem>
              <DropdownMenuItem
                variant='destructive'
                disabled={isReadOnly}
                onClick={() => onDeleteNode(node.id)}
              >
                <Trash2Icon />
                {t('node.deleteNode')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Handles row */}
      {(node.input_handles.length > 0 || node.output_handles.length > 0) && (
        <div className='flex items-start justify-between gap-2 border-b bg-background/60 px-3 py-2 text-[11px]'>
          <div className='space-y-1.5'>
            {node.input_handles.map((handle) => (
              <div
                key={handle.name}
                className='relative flex items-center gap-1.5 pl-1.5'
              >
                <Handle
                  type='target'
                  position={Position.Left}
                  id={handle.name}
                  className='!-left-[18px] !size-2.5 !border-2 !border-background !bg-primary'
                />
                <span className='font-mono font-medium'>{handle.name}</span>
                <span className='rounded bg-muted px-1 text-[10px] text-muted-foreground'>
                  {handle.kind}
                </span>
              </div>
            ))}
          </div>

          <div className='ml-auto space-y-1.5 text-right'>
            {node.output_handles.map((handle) => (
              <div
                key={handle.name}
                className='relative flex items-center justify-end gap-1.5 pr-1.5'
              >
                <span className='rounded bg-muted px-1 text-[10px] text-muted-foreground'>
                  {handle.kind}
                </span>
                <span className='font-mono font-medium'>{handle.name}</span>
                {handle.kind !== 'image' && (
                  <Handle
                    type='source'
                    position={Position.Right}
                    id={handle.name}
                    className='!-right-[18px] !size-2.5 !border-2 !border-background !bg-primary'
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Body */}
      <div className='space-y-3 p-3'>
        {errorDiagnostics.length > 0 && (
          <div
            className={cn(
              'flex items-start gap-1.5 rounded-md border px-2 py-1.5 text-[11px]',
              statusToneClasses.danger.badge,
            )}
          >
            <AlertCircleIcon className='mt-0.5 size-3.5 shrink-0' />
            <span className='line-clamp-2'>{errorDiagnostics[0]?.message}</span>
          </div>
        )}

        {/* Entry selectors */}
        {node.type === 'ds_sample_collection' && (
          <div className='nodrag space-y-1'>
            <Label className='text-[11px] text-muted-foreground'>
              {t('node.sampleCollection')}
            </Label>
            <Select
              value={node.mark_name ?? ''}
              disabled={isReadOnly}
              onValueChange={(value) =>
                void onPatchNode(node.id, { mark_name: value })
              }
            >
              <SelectTrigger size='sm' className='h-7 w-full font-mono text-xs'>
                <SelectValue placeholder={t('node.selectMark')} />
              </SelectTrigger>
              <SelectContent>
                {(availableInputs?.sample_collections ?? []).map((col) => (
                  <SelectItem
                    key={col.mark_name}
                    value={col.mark_name}
                    className='font-mono text-xs'
                  >
                    {col.mark_name} ({col.sample_count})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {node.type === 'ds_project_file' && (
          <div className='nodrag space-y-1'>
            <Label className='text-[11px] text-muted-foreground'>
              {t('node.projectFile')}
            </Label>
            <Select
              value={node.keyword ?? ''}
              disabled={isReadOnly}
              onValueChange={(value) =>
                void onPatchNode(node.id, { keyword: value })
              }
            >
              <SelectTrigger size='sm' className='h-7 w-full font-mono text-xs'>
                <SelectValue placeholder={t('node.selectKeyword')} />
              </SelectTrigger>
              <SelectContent>
                {[
                  ...(availableInputs?.project_marks ?? []),
                  ...(availableInputs?.project_files ?? []),
                ].map((item) => {
                  const fullKey = `proj:${item.keyword}`
                  return (
                    <SelectItem
                      key={fullKey}
                      value={fullKey}
                      className='font-mono text-xs'
                    >
                      {fullKey}
                    </SelectItem>
                  )
                })}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Scalar AST params */}
        {node.params_spec.length > 0 && (
          <div className='space-y-2'>
            {node.params_spec.map((spec) => {
              const hasParamKey = Object.hasOwn(node.params, spec.name)
              const currentValue = hasParamKey
                ? node.params[spec.name]
                : undefined
              const isOverridden =
                hasParamKey && !valuesEqual(currentValue, spec.default)
              return (
                <ParamControl
                  key={`${spec.name}:${String(currentValue ?? spec.default ?? '')}`}
                  spec={spec}
                  value={currentValue}
                  isOverridden={isOverridden}
                  disabled={isReadOnly}
                  upstreamColumns={upstreamColumns}
                  onCommit={(next) => void handleParamCommit(spec.name, next)}
                  onReset={() => void handleParamReset(spec.name)}
                />
              )
            })}
          </div>
        )}

        {/* Inline Previews */}
        {node.type === 'ds_transform' && (
          <div className='nodrag flex items-center justify-between gap-2 rounded-lg border bg-muted/20 px-2.5 py-2'>
            <div className='min-w-0'>
              <p className='text-[11px] font-medium'>{t('node.tableOutput')}</p>
              <p className='font-mono text-[11px] text-muted-foreground tabular-nums'>
                {shape && shape.length >= 2
                  ? t('node.tableShape', {
                      rows: shape[0].toLocaleString(),
                      cols: shape[1].toLocaleString(),
                    })
                  : node.freshness === 'missing'
                    ? t('node.notExecuted')
                    : t('node.cachedReady')}
              </p>
            </div>
            <Button
              type='button'
              size='xs'
              variant={node.freshness === 'stale' ? 'outline' : 'secondary'}
              disabled={node.freshness === 'missing' && !shape}
              onClick={() => onOpenTable(node)}
            >
              <Table2Icon className='size-3.5' />
              {t('node.viewTable')}
            </Button>
          </div>
        )}

        {node.type === 'ds_plot' && (
          <div className='nodrag space-y-2 rounded-lg border bg-muted/20 p-2'>
            {node.freshness !== 'missing' ? (
              <>
                <button
                  type='button'
                  onClick={() => onOpenImage(node)}
                  className='group relative block w-full overflow-hidden rounded-md border bg-background'
                >
                  {/* biome-ignore lint/performance/noImgElement: Authenticated dynamic backend plot thumbnail */}
                  <img
                    src={getDownstreamNodeArtifactUrl(
                      projectId,
                      wfUid,
                      node.id,
                      'png',
                      false,
                      cacheKey,
                    )}
                    alt={node.label || node.id}
                    className='h-36 w-full object-contain'
                  />
                  <span className='absolute right-1.5 bottom-1.5 flex items-center gap-1 rounded bg-background/90 px-1.5 py-0.5 text-[10px] shadow-xs'>
                    <ExpandIcon className='size-2.5' />
                    {t('node.zoom')}
                  </span>
                </button>
                <div className='flex items-center justify-between gap-1 text-[11px]'>
                  <span className='truncate font-mono text-muted-foreground'>
                    {plotOutputPath ?? ''}
                  </span>
                  <div className='flex shrink-0 items-center gap-1'>
                    <Button variant='ghost' size='xs' asChild>
                      <a
                        href={getDownstreamNodeArtifactUrl(
                          projectId,
                          wfUid,
                          node.id,
                          'png',
                          true,
                          cacheKey,
                        )}
                        download
                      >
                        <DownloadIcon className='size-3' />
                        PNG
                      </a>
                    </Button>
                    <Button variant='ghost' size='xs' asChild>
                      <a
                        href={getDownstreamNodeArtifactUrl(
                          projectId,
                          wfUid,
                          node.id,
                          'svg',
                          true,
                          cacheKey,
                        )}
                        download
                      >
                        <DownloadIcon className='size-3' />
                        SVG
                      </a>
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <div className='flex items-center justify-between text-[11px] text-muted-foreground'>
                <span className='truncate font-mono'>
                  {node.output || `outputs/${node.id}.png`}
                </span>
                <span>{t('node.notExecuted')}</span>
              </div>
            )}
          </div>
        )}

        {(node.type === 'ds_export' || node.type === 'ds_code') && (
          <div className='nodrag flex items-center justify-between gap-2 rounded-lg border bg-muted/20 px-2.5 py-2 text-[11px]'>
            <span className='truncate font-mono text-muted-foreground'>
              {exportOutputPath ?? (node.output || t('node.noOutputFile'))}
            </span>
            {node.freshness !== 'missing' &&
              (isDirectoryExport ? (
                <Button
                  type='button'
                  variant='ghost'
                  size='xs'
                  onClick={onOpenOutputs}
                >
                  <FileOutputIcon className='size-3' />
                  {t('node.browseOutputs')}
                </Button>
              ) : (
                <Button variant='ghost' size='xs' asChild>
                  <a
                    href={getDownstreamNodeArtifactUrl(
                      projectId,
                      wfUid,
                      node.id,
                      'png',
                      true,
                      cacheKey,
                    )}
                    download
                  >
                    <DownloadIcon className='size-3' />
                  </a>
                </Button>
              ))}
          </div>
        )}
      </div>
    </div>
  )
})
