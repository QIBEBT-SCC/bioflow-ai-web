import { ChevronDownIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { memo, type ReactNode } from 'react'
import { getTaskLogDownloadUrl } from '@/app/actions/task'
import { LogViewer } from '@/components/workflow/log-viewer'
import { useNodeRunLogStream } from '@/hooks/use-task'

export interface TerminalPanelProps {
  title?: ReactNode
  headerExtra?: ReactNode
  content: string
  isStreaming?: boolean
  truncated?: boolean
  downloadUrl?: string
  isOpen: boolean
  onToggle: () => void
  height: number
  onResizeStart: (e: React.MouseEvent) => void
}

export const TerminalPanel = memo(function TerminalPanel({
  title,
  headerExtra,
  content,
  isStreaming = false,
  truncated = false,
  downloadUrl,
  isOpen,
  onToggle,
  height,
  onResizeStart,
}: TerminalPanelProps) {
  const t = useTranslations('Project.runDetail.terminal')

  return (
    <div className='dark shrink-0 border-t'>
      {/* 拖拽调整把手 */}
      {isOpen && (
        <button
          type='button'
          aria-label={t('resizeHeight')}
          onMouseDown={onResizeStart}
          className='block h-1 w-full cursor-row-resize border-none bg-border p-0 transition-colors hover:bg-primary'
          title={t('resizeHeight')}
        />
      )}
      {/* 终端标题栏：点击展开/收起 */}
      <div className='flex w-full items-center bg-muted'>
        <button
          type='button'
          onClick={onToggle}
          className='flex min-w-0 flex-1 items-center gap-1.5 px-3 py-1 text-left transition-colors hover:bg-accent'
          title={isOpen ? t('collapse') : t('expand')}
        >
          <span className='truncate font-mono text-xs text-muted-foreground'>
            {title ?? t('title')}
          </span>
        </button>
        {headerExtra && (
          <div className='flex shrink-0 items-center gap-1.5 px-2'>
            {headerExtra}
          </div>
        )}
        <button
          type='button'
          onClick={onToggle}
          aria-label={isOpen ? t('collapse') : t('expand')}
          title={isOpen ? t('collapse') : t('expand')}
          className='flex shrink-0 items-center px-3 py-1.5 transition-colors hover:bg-accent'
        >
          <ChevronDownIcon
            className={`size-3 text-muted-foreground transition-transform duration-200 ${isOpen ? '' : 'rotate-180'}`}
          />
        </button>
      </div>
      {isOpen && (
        <div className='overflow-hidden' style={{ height }}>
          <LogViewer
            content={content}
            streaming={isStreaming}
            autoScroll
            truncated={truncated}
            downloadUrl={downloadUrl}
            className='rounded-none border-0'
            contentClassName='max-h-none flex-1'
            style={{ height }}
          />
        </div>
      )}
    </div>
  )
})

interface RunTerminalProps {
  taskUid?: string
  isStreaming: boolean
  isOpen: boolean
  onToggle: () => void
  height: number
  onResizeStart: (e: React.MouseEvent) => void
}

export const RunTerminal = memo(function RunTerminal({
  taskUid,
  isStreaming,
  isOpen,
  onToggle,
  height,
  onResizeStart,
}: RunTerminalProps) {
  const { content: logContent, truncated } = useNodeRunLogStream(
    taskUid ?? '',
    isStreaming,
    isOpen,
  )

  return (
    <TerminalPanel
      content={logContent ?? ''}
      isStreaming={isStreaming}
      truncated={truncated}
      downloadUrl={taskUid ? getTaskLogDownloadUrl(taskUid) : undefined}
      isOpen={isOpen}
      onToggle={onToggle}
      height={height}
      onResizeStart={onResizeStart}
    />
  )
})
