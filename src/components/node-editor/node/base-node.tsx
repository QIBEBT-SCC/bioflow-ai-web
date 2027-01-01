'use client'

import {
  type Node as FlowNode,
  Handle,
  Position,
  useNodeConnections,
  useNodeId,
  useNodesData,
} from '@xyflow/react'
import { cn } from 'cn'
import {
  BanIcon,
  CheckCircle2Icon,
  CircleDashedIcon,
  CircleSlashIcon,
  ClockIcon,
  InfoIcon,
  ListTodoIcon,
  Loader2Icon,
  XCircleIcon,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import React, {
  type HTMLAttributes,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { RUN_STATUS_APPEARANCE } from '@/lib/status'
import type { HandleDefine } from '@/types/node'
import { type NodeRunDataV2, NodeRunStatusV2 } from '@/types/workflow-v2'

// 纯函数定义 - 避免在组件内部重复创建
const calculateMaxRows = (
  inputs: HandleDefine[],
  outputs: HandleDefine[],
): number => {
  return Math.max(inputs.length, outputs.length)
}

const calculateTopPos = (index: number): number => {
  return (index + 2) * 6
}

interface BaseNodeProps {
  title: string
  description: string
  detailsTrigger?: React.ReactElement | null
  detailsContent?: React.ReactNode
  handles: {
    inputs: HandleDefine[]
    outputs: HandleDefine[]
  }
  color: {
    primary: string
    border: string
    bg: string
    indicatorColors: string[]
  }
  nodeComponent: React.ReactNode
  runData?: NodeRunDataV2
}

const BaseNode = memo(function BaseNode({
  title,
  description,
  detailsTrigger,
  detailsContent,
  handles,
  color,
  nodeComponent,
  runData,
}: BaseNodeProps) {
  const nodeId = useNodeId()
  const connections = useNodeConnections()
  const nodeData = useNodesData<FlowNode<{ run_data?: NodeRunDataV2 }, string>>(
    nodeId ?? '',
  )
  const effectiveRunData = runData ?? nodeData?.data.run_data

  const selectedCase = effectiveRunData?.control?.selected_case
  const maxRows = useMemo(
    () => calculateMaxRows(handles.inputs, handles.outputs),
    [handles.inputs, handles.outputs],
  )

  const isConnected = useCallback(
    (handleId: string) => {
      return connections.some(
        (connection) =>
          connection.sourceHandle === handleId ||
          connection.targetHandle === handleId,
      )
    },
    [connections],
  )

  const handlesElements = useMemo(
    () =>
      Array.from({ length: maxRows }).map((_, index) => {
        const input = handles.inputs[index]
        const output = handles.outputs[index]

        // 使用 input 或 output 的 name 作为唯一 key
        const key =
          input && output
            ? `${input.name}-${output.name}`
            : input
              ? `in-${input.name}`
              : output
                ? `out-${output.name}`
                : `empty-${index}`

        return (
          <div key={key}>
            {/* Input Handle */}
            {input && (
              <>
                <Handle
                  id={input.id ?? `${nodeId}-in-${input.name}`}
                  type='target'
                  position={Position.Left}
                  className={cn(
                    'left-3! size-2.5 rounded-full border border-border! bg-background! shadow-xs transition-all duration-200',
                    'hover:border-primary/50! hover:bg-primary/10! hover:scale-110!',
                    isConnected(input.id ?? `${nodeId}-in-${input.name}`) &&
                      'border-teal-500! bg-teal-100!',
                  )}
                  style={{
                    top: `calc(var(--spacing) * ${calculateTopPos(index)})`,
                  }}
                />
                <span
                  className='absolute left-6 -translate-y-1/2 select-none truncate text-xs text-muted-foreground'
                  title={input.description || undefined}
                  style={{
                    top: `calc(var(--spacing) * ${calculateTopPos(index)})`,
                  }}
                >
                  {input.label ?? input.name.replace('_', ' ')}
                </span>
              </>
            )}

            {/* Output Handle */}
            {output && (
              <>
                <span
                  className={cn(
                    'absolute right-6 -translate-y-1/2 select-none truncate text-end text-xs text-muted-foreground',
                    nodeData?.type === 'switch' && 'max-w-40',
                    selectedCase &&
                      (selectedCase === output.name
                        ? 'rounded bg-primary/10 px-1 font-medium text-primary'
                        : 'opacity-50'),
                  )}
                  title={output.description || undefined}
                  style={{
                    top: `calc(var(--spacing) * ${calculateTopPos(index)})`,
                  }}
                >
                  {output.label ?? output.name.replace('_', ' ')}
                </span>
                <Handle
                  id={output.id ?? `${nodeId}-out-${output.name}`}
                  type='source'
                  position={Position.Right}
                  className={cn(
                    'right-3! size-2.5 rounded-full border border-border bg-background! shadow-xs transition-all duration-200',
                    'hover:border-primary/50! hover:bg-primary/10! hover:scale-110!',
                    isConnected(output.id ?? `${nodeId}-out-${output.name}`) &&
                      'border-indigo-500! bg-indigo-100!',
                  )}
                  style={{
                    top: `calc(var(--spacing) * ${calculateTopPos(index)})`,
                  }}
                />
              </>
            )}
          </div>
        )
      }),
    [
      maxRows,
      handles.inputs,
      handles.outputs,
      nodeId,
      isConnected,
      selectedCase,
      nodeData?.type,
    ],
  )

  const separatorStyle = useMemo(
    () => ({
      paddingTop: `calc(var(--spacing) * ${6 * maxRows})`,
    }),
    [maxRows],
  )
  const usesCustomDetailsTrigger = detailsTrigger !== undefined

  return (
    <NodeCard className={cn('flex flex-col border-t-4', color.border)}>
      <NodeCardHeader className={cn(color.bg, 'border-b border-border/50')}>
        <Sheet>
          <div className='flex min-w-0 items-center gap-2'>
            <NodeTitle className={color.primary}>{title}</NodeTitle>
            {detailsTrigger && (
              <SheetTrigger asChild>{detailsTrigger}</SheetTrigger>
            )}
          </div>
          {!usesCustomDetailsTrigger && (
            <SheetTrigger asChild>
              <Button className='text-muted-foreground/70 transition-colors bg-transparent! hover:text-foreground'>
                <InfoIcon className='size-3.5' />
              </Button>
            </SheetTrigger>
          )}
          <SheetContent
            className={cn(
              detailsContent && 'gap-0 overflow-hidden sm:max-w-xl',
            )}
          >
            <SheetHeader className={cn(detailsContent && 'shrink-0')}>
              <SheetTitle>{title}</SheetTitle>
              <SheetDescription>{description}</SheetDescription>
            </SheetHeader>
            {detailsContent}
          </SheetContent>
        </Sheet>
      </NodeCardHeader>
      {/* flex-1 keeps the status bar pinned to the bottom when content is shorter than the card's min height */}
      <NodeCardContent className='flex-1'>
        {handlesElements}
        {/* 调整分隔线样式 */}
        <div
          className='mb-2 border-b border-border/50 pb-3'
          style={separatorStyle}
        />

        {nodeComponent}
      </NodeCardContent>
      {/* 调整 footer 位置和样式 */}
      {effectiveRunData && <RunStatusBar runData={effectiveRunData} />}
    </NodeCard>
  )
})

const NodeCard = memo(function NodeCard({
  className,
  ref,
  ...props
}: HTMLAttributes<HTMLDivElement> & { ref?: React.Ref<HTMLDivElement> }) {
  return (
    <div
      ref={ref}
      className={cn(
        'relative min-h-37.5 w-75 font-sans',
        'rounded-xl border-x border-b border-border bg-white shadow-sm transition-shadow duration-200',
        'hover:shadow-md',
        '[&.selected]:ring-1 [&.selected]:ring-foreground [&.selected]:shadow-lg',
        className,
      )}
      {...props}
    />
  )
})

const NodeCardHeader = memo(function NodeCardHeader({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        // remove duplicate borders/colors here, handled by parent
        'nodeDragable flex h-8 items-center justify-between px-4',
        className,
      )}
      {...props}
    />
  )
})

const NodeTitle = memo(function NodeTitle({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  // 字体加粗，颜色加深
  return (
    <span
      className={cn('min-w-0 truncate font-semibold text-sm', className)}
      {...props}
    />
  )
})

const NodeCardContent = memo(function NodeCardContent({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  return <div className={cn('pb-3', className)} {...props} />
})

const statusConfig = {
  [NodeRunStatusV2.PENDING]: {
    labelKey: 'pending' as const,
    icon: CircleDashedIcon,
    className: 'bg-slate-50 text-slate-700 border-slate-200',
  },
  [NodeRunStatusV2.READY]: {
    labelKey: 'ready' as const,
    icon: ClockIcon,
    className: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  [NodeRunStatusV2.QUEUED]: {
    labelKey: 'queued' as const,
    icon: ListTodoIcon,
    className: 'bg-violet-50 text-violet-700 border-violet-200',
  },
  [NodeRunStatusV2.RUNNING]: {
    labelKey: 'running' as const,
    icon: Loader2Icon,
    className: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  [NodeRunStatusV2.SUCCEEDED]: {
    labelKey: 'succeeded' as const,
    icon: CheckCircle2Icon,
    className: 'bg-green-50 text-green-700 border-green-200',
  },
  [NodeRunStatusV2.FAILED]: {
    labelKey: 'failed' as const,
    icon: XCircleIcon,
    className: 'bg-red-50 text-red-700 border-red-200',
  },
  [NodeRunStatusV2.SKIPPED]: {
    labelKey: 'skipped' as const,
    icon: RUN_STATUS_APPEARANCE.skipped.icon,
    className: 'border-dashed border-border bg-muted text-muted-foreground',
  },
  [NodeRunStatusV2.BLOCKED]: {
    labelKey: 'blocked' as const,
    icon: BanIcon,
    className: 'bg-gray-100 text-gray-600 border-gray-300',
  },
  [NodeRunStatusV2.CANCELLED]: {
    labelKey: 'cancelled' as const,
    icon: CircleSlashIcon,
    className: 'bg-gray-100 text-gray-600 border-gray-300',
  },
}

function formatTime(dateStr?: string | null) {
  if (!dateStr) return null
  try {
    const d = new Date(dateStr)
    return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}:${d.getSeconds().toString().padStart(2, '0')}`
  } catch {
    return null
  }
}

function calcDuration(
  start?: string | null,
  end?: string | null,
  now = Date.now(),
) {
  if (!start) return null
  const s = new Date(start).getTime()
  const e = end ? new Date(end).getTime() : now
  const sec = Math.max(0, Math.floor((e - s) / 1000))
  if (sec < 60) return `${sec}s`
  return `${Math.floor(sec / 60)}m ${sec % 60}s`
}

const RunStatusBar = memo(function RunStatusBar({
  runData,
}: {
  runData: NodeRunDataV2
}) {
  const t = useTranslations('editor.node_status')
  const isRunning =
    runData.status === NodeRunStatusV2.RUNNING &&
    Boolean(runData.start_time) &&
    !runData.end_time
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!isRunning) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [isRunning])

  if (runData.status === undefined) return null
  const cfg = statusConfig[runData.status]
  const Icon = cfg.icon
  const startStr = formatTime(runData.start_time)
  const duration = calcDuration(runData.start_time, runData.end_time, now)

  return (
    <div
      className={cn(
        'shrink-0 border-t rounded-b-[calc(var(--radius-xl)-1px)] px-3 py-2 text-xs flex flex-col gap-1',
        cfg.className,
      )}
    >
      <div className='flex items-center gap-1.5 font-medium'>
        <Icon
          className={cn(
            'size-3',
            runData.status === NodeRunStatusV2.RUNNING && 'animate-spin',
          )}
        />
        {t(cfg.labelKey)}
      </div>
      {startStr && (
        <div className='text-[10px] opacity-70 flex gap-2'>
          <span>{t('start_time', { time: startStr })}</span>
          {duration && <span>{t('duration', { duration })}</span>}
        </div>
      )}
    </div>
  )
})

export { BaseNode, NodeCard, NodeCardHeader, NodeTitle, NodeCardContent }
