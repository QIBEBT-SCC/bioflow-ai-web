import {
  BarChart3Icon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FileJsonIcon,
  FileTextIcon,
  RefreshCwIcon,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import type React from 'react'
import { memo, type ReactNode, useCallback, useMemo, useState } from 'react'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import {
  FileTree,
  FileTreeFile,
  FileTreeFolder,
} from '@/components/ui/file-tree'
import { useRunNowMs } from '@/components/workflow/run-duration'
import { RunStatusBadge } from '@/components/workflow/run-status'
import {
  formatDurationSeconds,
  getRunDurationMetrics,
} from '@/lib/run-duration'
import {
  getWorkflowRunDisplayStatus,
  RUN_STATUS_APPEARANCE,
} from '@/lib/status'
import type { RunFileNode } from '@/types/run'
import type { WorkflowRunV2 } from '@/types/workflow-v2'

export interface LeftPanelStatRow {
  label: string
  value: ReactNode
}

function collectFilePaths(
  nodes: RunFileNode[],
  result = new Set<string>(),
): Set<string> {
  for (const node of nodes) {
    if (node.type === 'file') {
      result.add(node.path)
    } else {
      collectFilePaths(node.children, result)
    }
  }
  return result
}

function renderOutputNode(node: RunFileNode) {
  if (node.type === 'folder') {
    return (
      <FileTreeFolder key={node.path} path={node.path} name={node.name}>
        {node.children.map(renderOutputNode)}
      </FileTreeFolder>
    )
  }
  return (
    <FileTreeFile
      key={node.path}
      path={node.path}
      name={node.name}
      icon={
        node.iconType === 'json' ? (
          <FileJsonIcon className='size-4 text-yellow-500' />
        ) : undefined
      }
    />
  )
}

export interface FileSidebarPanelProps {
  statsTitle?: string
  statsRows?: LeftPanelStatRow[]
  filesTitle?: string
  files?: RunFileNode[]
  emptyFilesText?: string
  selectedFile?: string
  defaultExpandedPaths?: Set<string>
  onSelectFile: (path: string) => void
  onRefreshFiles: () => void
  filesRefreshing: boolean
  isOpen: boolean
  width: number
  onToggle: () => void
  onResizeStart: (e: React.MouseEvent) => void
}

const DEFAULT_EXPANDED_PATHS = new Set(['results', 'logs', 'reports'])

export const FileSidebarPanel = memo(function FileSidebarPanel({
  statsTitle,
  statsRows,
  filesTitle,
  files,
  emptyFilesText,
  selectedFile,
  defaultExpandedPaths,
  onSelectFile,
  onRefreshFiles,
  filesRefreshing,
  isOpen,
  width,
  onToggle,
  onResizeStart,
}: FileSidebarPanelProps) {
  const t = useTranslations('Project.runDetail.leftPanel')
  const [statsOpen, setStatsOpen] = useState(true)
  const filePaths = useMemo(() => collectFilePaths(files ?? []), [files])
  const handleSelect = useCallback(
    (path: string) => {
      if (filePaths.has(path)) onSelectFile(path)
    },
    [filePaths, onSelectFile],
  )
  const treeNodes = useMemo(() => (files ?? []).map(renderOutputNode), [files])

  return (
    <div className='flex shrink-0'>
      {/* 面板内容 */}
      <div
        className={`flex flex-col overflow-y-auto bg-background overflow-hidden ${isOpen ? 'opacity-100' : 'w-0 opacity-0'}`}
        style={isOpen ? { width } : undefined}
      >
        {/* 可折叠区块：运行统计 */}
        {statsRows && statsRows.length > 0 && (
          <Collapsible open={statsOpen} onOpenChange={setStatsOpen}>
            <CollapsibleTrigger className='flex w-full items-center justify-between px-4 py-3 text-sm font-medium hover:bg-muted/50 border-b'>
              <div className='flex items-center gap-2'>
                <BarChart3Icon className='size-4 text-muted-foreground' />
                {statsTitle ?? t('statistics')}
              </div>
              <ChevronDownIcon
                className={`size-4 text-muted-foreground transition-transform ${statsOpen ? 'rotate-180' : ''}`}
              />
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className='px-4 py-3 space-y-2 border-b bg-muted/20'>
                {statsRows.map(({ label, value }) => (
                  <div key={label} className='flex justify-between text-sm'>
                    <span className='text-muted-foreground'>{label}</span>
                    <span className='font-medium tabular-nums'>{value}</span>
                  </div>
                ))}
              </div>
            </CollapsibleContent>
          </Collapsible>
        )}

        {/* 输出文件树 */}
        <div className='flex-1 overflow-y-auto'>
          <div className='px-4 py-3 text-sm font-medium border-b flex items-center gap-2 sticky top-0 bg-background'>
            <FileTextIcon className='size-4 text-muted-foreground' />
            {filesTitle ?? t('outputFiles')}
            <button
              type='button'
              onClick={onRefreshFiles}
              disabled={filesRefreshing}
              aria-label={t('refreshFiles')}
              title={t('refreshFiles')}
              className='ml-auto rounded p-1 hover:bg-muted disabled:opacity-50'
            >
              <RefreshCwIcon
                className={`size-4 ${filesRefreshing ? 'animate-spin' : ''}`}
              />
            </button>
          </div>
          <div className='p-2'>
            {treeNodes.length === 0 && emptyFilesText ? (
              <p className='px-2 py-6 text-center text-xs text-muted-foreground'>
                {emptyFilesText}
              </p>
            ) : (
              <FileTree
                defaultExpanded={defaultExpandedPaths}
                selectedPath={selectedFile}
                onSelect={handleSelect}
              >
                {treeNodes}
              </FileTree>
            )}
          </div>
        </div>
      </div>

      {/* VSCode 式折叠把手 / 拖拽调宽把手 */}
      <button
        type='button'
        onClick={onToggle}
        onMouseDown={onResizeStart}
        className='w-4 shrink-0 border-r flex items-center justify-center hover:bg-muted/60 transition-colors bg-background group relative cursor-col-resize'
        title={isOpen ? t('resizeOrCollapse') : t('expandPanel')}
        aria-label={isOpen ? t('resizeOrCollapse') : t('expandPanel')}
      >
        <div className='absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity'>
          {isOpen ? (
            <ChevronLeftIcon className='size-3 text-muted-foreground' />
          ) : (
            <ChevronRightIcon className='size-3 text-muted-foreground' />
          )}
        </div>
      </button>
    </div>
  )
})

interface RunLeftPanelProps {
  run: WorkflowRunV2 | null
  runFiles?: RunFileNode[]
  selectedFile?: string
  onSelectFile: (path: string) => void
  onRefreshFiles: () => void
  filesRefreshing: boolean
  isOpen: boolean
  width: number
  onToggle: () => void
  onResizeStart: (e: React.MouseEvent) => void
}

function useRunLeftPanelStatsRows(
  run: WorkflowRunV2 | null,
): LeftPanelStatRow[] {
  const t = useTranslations('Project.runDetail.leftPanel')
  const tRunStatus = useTranslations('workflowMonitor.status')
  const durationT = useTranslations('task.duration')
  const isActive = Boolean(
    run && !run.settled && run.start_time && !run.end_time,
  )
  const nowMs = useRunNowMs(isActive)
  const durationMetrics = run ? getRunDurationMetrics(run, nowMs) : null
  const formatDuration = (seconds: number | null) =>
    formatDurationSeconds(seconds, (key, values) => durationT(key, values))
  const displayStatus = run ? getWorkflowRunDisplayStatus(run) : null

  const durationRows: LeftPanelStatRow[] = durationMetrics?.hasSplit
    ? [
        {
          label: t('currentDuration'),
          value: formatDuration(durationMetrics.currentSeconds),
        },
        {
          label: t('cumulativeDuration'),
          value: formatDuration(durationMetrics.totalSeconds),
        },
      ]
    : [
        {
          label: t('duration'),
          value:
            durationMetrics && durationMetrics.totalSeconds !== null
              ? formatDuration(durationMetrics.totalSeconds)
              : '--',
        },
      ]

  return [
    {
      label: t('status'),
      value: displayStatus ? (
        <RunStatusBadge
          status={displayStatus}
          label={tRunStatus(RUN_STATUS_APPEARANCE[displayStatus].labelKey)}
        />
      ) : (
        '--'
      ),
    },
    {
      label: t('totalTasks'),
      value: run?.node_statistics.total ?? '--',
    },
    {
      label: t('runningTasks'),
      value: run?.node_statistics.running ?? '--',
    },
    {
      label: t('successTasks'),
      value: run?.node_statistics.succeeded ?? '--',
    },
    ...((run?.node_statistics.skipped ?? 0) > 0
      ? [{ label: t('skippedTasks'), value: run?.node_statistics.skipped }]
      : []),
    {
      label: t('failedTasks'),
      value: run?.node_statistics.failed ?? '--',
    },
    {
      label: t('blockedTasks'),
      value: run?.node_statistics.blocked ?? '--',
    },
    ...((run?.node_statistics.cancelled ?? 0) > 0
      ? [
          {
            label: t('cancelledTasks'),
            value: run?.node_statistics.cancelled ?? 0,
          },
        ]
      : []),
    {
      label: t('readyQueued'),
      value: run
        ? `${run.node_statistics.ready} / ${run.node_statistics.queued}`
        : '--',
    },
    ...((run?.node_statistics.reused ?? 0) > 0
      ? [
          {
            label: t('reusedTasks'),
            value: run?.node_statistics.reused ?? 0,
          },
        ]
      : []),
    ...durationRows,
  ]
}

export const RunLeftPanel = memo(function RunLeftPanel({
  run,
  runFiles,
  selectedFile,
  onSelectFile,
  onRefreshFiles,
  filesRefreshing,
  isOpen,
  width,
  onToggle,
  onResizeStart,
}: RunLeftPanelProps) {
  const statsRows = useRunLeftPanelStatsRows(run)

  return (
    <FileSidebarPanel
      statsRows={statsRows}
      files={runFiles}
      selectedFile={selectedFile}
      defaultExpandedPaths={DEFAULT_EXPANDED_PATHS}
      onSelectFile={onSelectFile}
      onRefreshFiles={onRefreshFiles}
      filesRefreshing={filesRefreshing}
      isOpen={isOpen}
      width={width}
      onToggle={onToggle}
      onResizeStart={onResizeStart}
    />
  )
})
