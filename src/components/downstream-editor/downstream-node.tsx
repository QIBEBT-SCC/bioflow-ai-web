'use client'

import {
  Handle,
  type Node,
  type NodeProps,
  Position,
  useNodeConnections,
  useUpdateNodeInternals,
} from '@xyflow/react'
import { cn } from 'cn'
import {
  AlertCircleIcon,
  BanIcon,
  CheckCircle2Icon,
  CircleDashedIcon,
  ClockIcon,
  Code2Icon,
  Columns3Icon,
  DownloadIcon,
  ExpandIcon,
  FileOutputIcon,
  Loader2Icon,
  PlayIcon,
  RotateCcwIcon,
  Table2Icon,
  Trash2Icon,
  XCircleIcon,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { memo, useCallback, useEffect, useState } from 'react'
import { getDownstreamNodeArtifactUrl } from '@/app/actions/downstream'
import {
  downstreamConnectedHandleClass,
  downstreamNodeColors,
} from '@/components/downstream-editor/node-colors'
import {
  NodeCard,
  NodeCardContent,
  NodeCardHeader,
  NodeTitle,
} from '@/components/node-editor/node/base-node'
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
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { useDownstreamNodeTablePreview } from '@/hooks/use-downstream'
import { statusToneClasses } from '@/lib/status'
import type {
  AvailableInputsResponse,
  DownstreamFreshness,
  DownstreamNode,
  DownstreamNodePatch,
  DownstreamNodeRunStatus,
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

interface StatusAppearance {
  icon: typeof CircleDashedIcon
  key: string
  className: string
  spinning: boolean
}

function resolveStatusAppearance(
  freshness: DownstreamFreshness,
  liveStatus: DownstreamNodeRunStatus | undefined,
): StatusAppearance {
  if (liveStatus === 'running') {
    return {
      icon: Loader2Icon,
      key: 'live.running',
      className: 'bg-blue-50 text-blue-700 border-blue-200',
      spinning: true,
    }
  }
  if (liveStatus === 'failed' || freshness === 'failed') {
    return {
      icon: XCircleIcon,
      key: 'freshness.failed',
      className: 'bg-red-50 text-red-700 border-red-200',
      spinning: false,
    }
  }
  if (liveStatus === 'cancelled') {
    return {
      icon: BanIcon,
      key: 'live.cancelled',
      className: 'bg-gray-100 text-gray-600 border-gray-300',
      spinning: false,
    }
  }
  if (
    liveStatus === 'succeeded' ||
    liveStatus === 'cached' ||
    freshness === 'fresh'
  ) {
    return {
      icon: CheckCircle2Icon,
      key: 'freshness.fresh',
      className: 'bg-green-50 text-green-700 border-green-200',
      spinning: false,
    }
  }
  if (freshness === 'stale') {
    return {
      icon: ClockIcon,
      key: 'freshness.stale',
      className: 'bg-amber-50 text-amber-700 border-amber-200',
      spinning: false,
    }
  }
  return {
    icon: CircleDashedIcon,
    key: 'freshness.missing',
    className: 'bg-slate-50 text-slate-600 border-slate-200',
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
  focusRing,
  upstreamColumns,
  onCommit,
  onReset,
}: {
  spec: DownstreamParamSpec
  value: unknown
  isOverridden: boolean
  disabled: boolean
  focusRing: string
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
        <Label className='truncate font-mono text-xs text-foreground'>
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
        <div className='flex items-center justify-between rounded-md border border-input bg-muted/20 px-2 py-1'>
          <span className='font-mono text-xs text-muted-foreground'>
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
          <SelectTrigger
            size='sm'
            className={cn(
              'h-7 w-full border-input font-mono text-xs',
              focusRing,
            )}
          >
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
            className={cn(
              'h-7 min-w-0 flex-1 border-input font-mono text-xs',
              focusRing,
            )}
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

const DownstreamStatusBar = memo(function DownstreamStatusBar({
  nodeId,
  nodeTypeLabel,
  freshness,
  liveStatus,
}: {
  nodeId: string
  nodeTypeLabel: string
  freshness: DownstreamFreshness
  liveStatus?: DownstreamNodeRunStatus
}) {
  const t = useTranslations('Downstream')
  const statusInfo = resolveStatusAppearance(freshness, liveStatus)
  const StatusIcon = statusInfo.icon

  return (
    <div
      className={cn(
        'shrink-0 border-t rounded-b-[calc(var(--radius-xl)-1px)] px-3 py-2 text-xs flex items-center justify-between gap-2',
        statusInfo.className,
      )}
    >
      <div className='flex items-center gap-1.5 font-medium'>
        <StatusIcon
          className={cn('size-3', statusInfo.spinning && 'animate-spin')}
        />
        <span>{t(statusInfo.key)}</span>
      </div>
      <span
        className='truncate font-mono text-[10px] opacity-75'
        title={`${nodeId} · ${nodeTypeLabel}`}
      >
        {nodeTypeLabel}
      </span>
    </div>
  )
})

const calculateTopPos = (index: number) => (index + 2) * 6

const MAX_PREVIEW_COLS = 6
const TABLE_EXT_RE = /\.(csv|tsv|parquet)$/i

function formatPreviewCell(value: unknown): string {
  if (value === null || value === undefined) return 'NULL'
  if (typeof value === 'boolean') return value ? 'true' : 'false'
  return String(value)
}

const NodeInlineTablePreview = memo(function NodeInlineTablePreview({
  projectId,
  wfUid,
  node,
  cacheKey,
  enabled,
  shape,
  onOpenTable,
}: {
  projectId: string
  wfUid: string
  node: DownstreamNode
  cacheKey: string
  enabled: boolean
  shape: number[] | null
  onOpenTable: (node: DownstreamNode) => void
}) {
  const t = useTranslations('Downstream')
  const { data, isLoading, isError } = useDownstreamNodeTablePreview(
    projectId,
    wfUid,
    node.id,
    cacheKey,
    enabled,
  )

  const displayRows = data
    ? data.row_count
    : shape && shape.length >= 2
      ? shape[0]
      : null
  const displayCols = data
    ? data.columns.length
    : shape && shape.length >= 2
      ? shape[1]
      : null

  const shapeLabel =
    displayRows !== null && displayCols !== null
      ? t('node.tableShape', {
          rows: displayRows.toLocaleString(),
          cols: displayCols.toLocaleString(),
        })
      : !enabled
        ? t('node.notExecuted')
        : t('node.cachedReady')

  const visibleCols = data ? data.page.columns.slice(0, MAX_PREVIEW_COLS) : []
  const hiddenColCount = data
    ? Math.max(0, data.page.columns.length - visibleCols.length)
    : 0
  const previewRows = data
    ? data.page.rows.map((cells, idx) => ({
        cells,
        rowNumber: data.page.offset + idx + 1,
      }))
    : []

  return (
    <div className='nodrag nowheel overflow-hidden rounded-md border border-border/60 bg-muted/30'>
      <div className='flex items-center justify-between gap-2 border-b bg-muted/40 px-2 py-1.5'>
        <div className='flex min-w-0 items-center gap-1.5'>
          <Table2Icon className='size-3.5 shrink-0 text-muted-foreground' />
          <span className='truncate font-mono text-[11px] text-muted-foreground tabular-nums'>
            {shapeLabel}
          </span>
        </div>
        <Button
          type='button'
          size='xs'
          variant={node.freshness === 'stale' ? 'outline' : 'secondary'}
          disabled={!enabled}
          onClick={() => onOpenTable(node)}
        >
          <ExpandIcon className='size-3' />
          {t('node.viewTable')}
        </Button>
      </div>

      {!enabled ? (
        <p className='px-2 py-2.5 text-[11px] text-muted-foreground'>
          {t('node.notExecuted')}
        </p>
      ) : isLoading ? (
        <div className='space-y-1 p-2'>
          <Skeleton className='h-4 w-full' />
          <Skeleton className='h-4 w-full' />
          <Skeleton className='h-4 w-full' />
        </div>
      ) : isError || !data ? (
        <p className='px-2 py-2.5 text-[11px] text-muted-foreground'>
          {t('node.tableUnavailable')}
        </p>
      ) : visibleCols.length === 0 || previewRows.length === 0 ? (
        <p className='px-2 py-2.5 text-[11px] text-muted-foreground'>
          {t('node.emptyTable')}
        </p>
      ) : (
        <>
          <div className='max-h-36 overflow-x-auto overflow-y-hidden bg-background'>
            <table className='w-full border-collapse font-mono text-[10px]'>
              <thead className='border-b bg-muted/30 text-left text-muted-foreground'>
                <tr>
                  {visibleCols.map((col) => (
                    <th
                      key={col}
                      className='max-w-24 truncate px-1.5 py-1 font-medium'
                      title={col}
                    >
                      {col}
                    </th>
                  ))}
                  {hiddenColCount > 0 && (
                    <th className='px-1.5 py-1 font-normal text-muted-foreground/70'>
                      {t('node.moreColumns', { count: hiddenColCount })}
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {previewRows.map(({ cells, rowNumber }) => (
                  <tr key={rowNumber} className='border-b last:border-b-0'>
                    {visibleCols.map((colName, colIdx) => {
                      const val = cells[colIdx]
                      const text = formatPreviewCell(val)
                      return (
                        <td
                          key={colName}
                          title={text}
                          className={cn(
                            'max-w-24 truncate px-1.5 py-1 whitespace-nowrap',
                            (val === null || val === undefined) &&
                              'italic text-muted-foreground/60',
                            typeof val === 'number' && 'tabular-nums',
                          )}
                        >
                          {text}
                        </td>
                      )
                    })}
                    {hiddenColCount > 0 && (
                      <td className='px-1.5 py-1 text-muted-foreground/50'>
                        …
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.row_count > previewRows.length && (
            <div className='border-t bg-muted/20 px-2 py-1 text-[10px] text-muted-foreground tabular-nums'>
              {t('node.moreRows', {
                shown: previewRows.length,
                total: data.row_count.toLocaleString(),
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
})

export const DownstreamFlowNodeCard = memo(function DownstreamFlowNodeCard({
  data,
}: NodeProps<DownstreamFlowNode>) {
  const t = useTranslations('Downstream')
  const isReadOnly = useReadOnly()
  const updateNodeInternals = useUpdateNodeInternals()
  const connections = useNodeConnections()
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

  const handleSignatureKey = `${node.input_handles.map((h) => `${h.name}:${h.kind}`).join(',')}|${node.output_handles.map((h) => `${h.name}:${h.kind}`).join(',')}`
  useEffect(() => {
    if (handleSignatureKey.length >= 0) {
      updateNodeInternals(node.id)
    }
  }, [node.id, handleSignatureKey, updateNodeInternals])

  const isInputConnected = useCallback(
    (handleName: string) =>
      connections.some(
        (c) => c.target === node.id && c.targetHandle === handleName,
      ),
    [connections, node.id],
  )
  const isOutputConnected = useCallback(
    (handleName: string) =>
      connections.some(
        (c) => c.source === node.id && c.sourceHandle === handleName,
      ),
    [connections, node.id],
  )

  const color = downstreamNodeColors[node.type] ?? downstreamNodeColors.ds_code
  const isRunning = liveStatus === 'running'
  const errorDiagnostics = node.diagnostics.filter((d) => d.level === 'error')
  const maxRows = Math.max(
    node.input_handles.length,
    node.output_handles.length,
  )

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
  const projectInputItems = [
    ...(availableInputs?.project_marks ?? []),
    ...(availableInputs?.project_files ?? []),
  ]
  const selectedProjectItem =
    node.type === 'ds_project_file' && node.keyword
      ? projectInputItems.find(
          (item) => `proj:${item.keyword}` === node.keyword,
        )
      : undefined
  const isProjectTableFile = Boolean(
    selectedProjectItem &&
      !selectedProjectItem.is_dir &&
      TABLE_EXT_RE.test(selectedProjectItem.rel_path),
  )
  const isExportTableFile = Boolean(
    node.type === 'ds_export' &&
      (exportOutputPath || node.output) &&
      TABLE_EXT_RE.test(exportOutputPath ?? node.output ?? ''),
  )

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
    <NodeCard className={cn('flex flex-col border-t-4', color.border)}>
      <NodeCardHeader className={cn(color.bg, 'border-b border-border/50')}>
        <NodeTitle className={color.primary} title={node.label || node.id}>
          {node.label || node.id}
        </NodeTitle>

        <div className='nodrag flex shrink-0 items-center gap-0.5'>
          <Button
            type='button'
            variant='ghost'
            size='icon-xs'
            onClick={() => onOpenInspector(node.id)}
            title={t('node.inspectCodeLog')}
            aria-label={t('node.inspectCodeLog')}
            className='size-6 bg-transparent! text-muted-foreground/70 transition-colors hover:text-foreground'
          >
            <Code2Icon className='size-3.5' />
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type='button'
                variant='ghost'
                size='icon-xs'
                title={t('node.runActions')}
                aria-label={t('node.runActions')}
                className='size-6 bg-transparent! text-muted-foreground/70 transition-colors hover:text-foreground'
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
      </NodeCardHeader>

      <NodeCardContent className='flex-1'>
        {maxRows > 0 && (
          <>
            {Array.from({ length: maxRows }).map((_, index) => {
              const input = node.input_handles[index]
              const output = node.output_handles[index]
              const topStyle = {
                top: `calc(var(--spacing) * ${calculateTopPos(index)})`,
              }
              const key =
                input && output
                  ? `${input.name}-${output.name}`
                  : input
                    ? `in-${input.name}`
                    : `out-${output.name}`

              return (
                <div key={key}>
                  {input && (
                    <>
                      <Handle
                        id={input.name}
                        type='target'
                        position={Position.Left}
                        className={cn(
                          'left-3! size-2.5 rounded-full border border-border! bg-background! shadow-xs transition-all duration-200',
                          'hover:border-primary/50! hover:bg-primary/10! hover:scale-110!',
                          isInputConnected(input.name) &&
                            downstreamConnectedHandleClass(input.kind),
                        )}
                        style={topStyle}
                      />
                      <span
                        className='absolute left-6 -translate-y-1/2 max-w-[112px] select-none truncate text-xs text-muted-foreground'
                        title={`${input.name} (${input.kind})`}
                        style={topStyle}
                      >
                        {input.name}{' '}
                        <span className='opacity-60'>({input.kind})</span>
                      </span>
                    </>
                  )}

                  {output && (
                    <>
                      <span
                        className={cn(
                          'absolute -translate-y-1/2 max-w-[112px] select-none truncate text-end text-xs text-muted-foreground',
                          output.kind === 'image' ? 'right-4' : 'right-6',
                        )}
                        title={`${output.name} (${output.kind})`}
                        style={topStyle}
                      >
                        <span className='opacity-60'>({output.kind})</span>{' '}
                        {output.name}
                      </span>
                      {output.kind !== 'image' && (
                        <Handle
                          id={output.name}
                          type='source'
                          position={Position.Right}
                          className={cn(
                            'right-3! size-2.5 rounded-full border border-border bg-background! shadow-xs transition-all duration-200',
                            'hover:border-primary/50! hover:bg-primary/10! hover:scale-110!',
                            isOutputConnected(output.name) &&
                              downstreamConnectedHandleClass(output.kind),
                          )}
                          style={topStyle}
                        />
                      )}
                    </>
                  )}
                </div>
              )
            })}
            <div
              className='mb-2 border-b border-border/50 pb-3'
              style={{
                paddingTop: `calc(var(--spacing) * ${6 * maxRows})`,
              }}
            />
          </>
        )}

        <div className='space-y-3 px-3 pt-1'>
          {errorDiagnostics.length > 0 && (
            <div
              className={cn(
                'flex items-start gap-1.5 rounded-md border px-2 py-1.5 text-[11px]',
                statusToneClasses.danger.badge,
              )}
            >
              <AlertCircleIcon className='mt-0.5 size-3.5 shrink-0' />
              <span className='line-clamp-2'>
                {errorDiagnostics[0]?.message}
              </span>
            </div>
          )}

          {/* Entry selectors */}
          {node.type === 'ds_sample_collection' && (
            <div className='nodrag space-y-1'>
              <Label className='text-xs font-medium'>
                {t('node.sampleCollection')}
              </Label>
              <Select
                value={node.mark_name ?? ''}
                disabled={isReadOnly}
                onValueChange={(value) =>
                  void onPatchNode(node.id, { mark_name: value })
                }
              >
                <SelectTrigger
                  size='sm'
                  className={cn(
                    'h-7 w-full border-input font-mono text-xs',
                    color.focusRing,
                  )}
                >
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
            <div className='nodrag space-y-2'>
              <div className='space-y-1'>
                <Label className='text-xs font-medium'>
                  {t('node.projectFile')}
                </Label>
                <Select
                  value={node.keyword ?? ''}
                  disabled={isReadOnly}
                  onValueChange={(value) =>
                    void onPatchNode(node.id, { keyword: value })
                  }
                >
                  <SelectTrigger
                    size='sm'
                    className={cn(
                      'h-7 w-full border-input font-mono text-xs',
                      color.focusRing,
                    )}
                  >
                    <SelectValue placeholder={t('node.selectKeyword')} />
                  </SelectTrigger>
                  <SelectContent>
                    {projectInputItems.map((item) => {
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
              {isProjectTableFile && (
                <NodeInlineTablePreview
                  projectId={projectId}
                  wfUid={wfUid}
                  node={node}
                  cacheKey={cacheKey}
                  enabled={true}
                  shape={null}
                  onOpenTable={onOpenTable}
                />
              )}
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
                    focusRing={color.focusRing}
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
            <NodeInlineTablePreview
              projectId={projectId}
              wfUid={wfUid}
              node={node}
              cacheKey={cacheKey}
              enabled={node.freshness !== 'missing' || shape !== null}
              shape={shape}
              onOpenTable={onOpenTable}
            />
          )}

          {node.type === 'ds_plot' && (
            <div className='nodrag space-y-2 rounded-md border border-border/60 bg-muted/30 p-2'>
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
            <div className='space-y-2'>
              <div className='nodrag flex items-center justify-between gap-2 rounded-md border border-border/60 bg-muted/30 px-2.5 py-2 text-[11px]'>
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
              {isExportTableFile && node.freshness !== 'missing' && (
                <NodeInlineTablePreview
                  projectId={projectId}
                  wfUid={wfUid}
                  node={node}
                  cacheKey={cacheKey}
                  enabled={true}
                  shape={null}
                  onOpenTable={onOpenTable}
                />
              )}
            </div>
          )}
        </div>
      </NodeCardContent>

      <DownstreamStatusBar
        nodeId={node.id}
        nodeTypeLabel={t(`nodeTypes.${node.type}`)}
        freshness={node.freshness}
        liveStatus={liveStatus}
      />
    </NodeCard>
  )
})
