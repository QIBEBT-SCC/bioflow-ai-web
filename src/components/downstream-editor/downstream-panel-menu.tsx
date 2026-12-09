'use client'

import { cn } from 'cn'
import {
  BarChart3Icon,
  ChevronRightIcon,
  Code2Icon,
  FileInputIcon,
  FileOutputIcon,
  FolderKanbanIcon,
  Table2Icon,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import type React from 'react'
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import type { DownstreamNodeType } from '@/types/downstream'

export interface DownstreamMenuItem {
  type: DownstreamNodeType
  Icon: React.ElementType
}

export interface DownstreamMenuGroup {
  key: 'io' | 'analysis' | 'programming'
  Icon: React.ElementType
  items: DownstreamMenuItem[]
}

export const DOWNSTREAM_MENU_GROUPS: DownstreamMenuGroup[] = [
  {
    key: 'io',
    Icon: FileInputIcon,
    items: [
      { type: 'ds_sample_collection', Icon: FolderKanbanIcon },
      { type: 'ds_project_file', Icon: FileInputIcon },
    ],
  },
  {
    key: 'analysis',
    Icon: BarChart3Icon,
    items: [
      { type: 'ds_transform', Icon: Table2Icon },
      { type: 'ds_plot', Icon: BarChart3Icon },
    ],
  },
  {
    key: 'programming',
    Icon: Code2Icon,
    items: [
      { type: 'ds_code', Icon: Code2Icon },
      { type: 'ds_export', Icon: FileOutputIcon },
    ],
  },
]

interface DownstreamPanelMenuProps {
  isOpen: boolean
  position: { x: number; y: number }
  onClose: () => void
  onSelectNode: (nodeType: DownstreamNodeType) => void
}

/** Floating right-click context menu for adding downstream nodes on the canvas. */
export function DownstreamPanelMenu({
  isOpen,
  position,
  onClose,
  onSelectNode,
}: DownstreamPanelMenuProps) {
  const t = useTranslations('Downstream')
  const [activeMenu, setActiveMenu] = useState<string | null>(null)
  const [adjustedPosition, setAdjustedPosition] = useState(position)
  const menuRef = useRef<HTMLDivElement>(null)
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  const cancelClose = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
  }, [])

  const scheduleClose = useCallback(() => {
    cancelClose()
    closeTimerRef.current = setTimeout(() => setActiveMenu(null), 150)
  }, [cancelClose])

  useEffect(() => {
    return () => cancelClose()
  }, [cancelClose])

  useLayoutEffect(() => {
    if (!isOpen || !menuRef.current) return
    const { width, height } = menuRef.current.getBoundingClientRect()
    const vw = window.innerWidth
    const vh = window.innerHeight
    setAdjustedPosition({
      x: position.x + width > vw ? Math.max(10, vw - width - 10) : position.x,
      y: position.y + height > vh ? Math.max(10, vh - height - 10) : position.y,
    })
  }, [isOpen, position])

  useEffect(() => {
    if (!isOpen) {
      setActiveMenu(null)
      return
    }
    const handleMouseDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onCloseRef.current()
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current()
      }
    }
    document.addEventListener('mousedown', handleMouseDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleMouseDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  if (!isOpen) return null

  return (
    <div
      ref={menuRef}
      className='fixed z-50 bg-popover text-popover-foreground rounded-lg shadow-lg border overflow-visible min-w-[200px] animate-in fade-in zoom-in-95'
      style={{ left: adjustedPosition.x, top: adjustedPosition.y }}
      role='menu'
      tabIndex={-1}
      onMouseLeave={scheduleClose}
      onMouseEnter={cancelClose}
    >
      <div className='py-1'>
        {DOWNSTREAM_MENU_GROUPS.map((group) => {
          const GroupIcon = group.Icon
          return (
            <div key={group.key} className='relative'>
              <button
                type='button'
                onMouseEnter={() => {
                  cancelClose()
                  setActiveMenu(group.key)
                }}
                onFocus={() => setActiveMenu(group.key)}
                className={cn(
                  'w-full text-left px-4 py-2 text-sm hover:bg-accent flex items-center justify-between transition-colors',
                  activeMenu === group.key && 'bg-accent/50',
                )}
              >
                <span className='flex items-center'>
                  <GroupIcon className='size-4 mr-2' />
                  {t(`menu.${group.key}`)}
                </span>
                <ChevronRightIcon className='size-4' />
              </button>

              {activeMenu === group.key && (
                <div
                  role='menu'
                  tabIndex={-1}
                  className='absolute left-full top-0 bg-popover text-popover-foreground border rounded-lg shadow-lg py-1 min-w-[200px] z-[100] animate-in fade-in slide-in-from-left-1'
                  onMouseEnter={cancelClose}
                  onMouseLeave={scheduleClose}
                >
                  {group.items.map((item) => {
                    const ItemIcon = item.Icon
                    return (
                      <button
                        key={item.type}
                        type='button'
                        role='menuitem'
                        onClick={() => {
                          onSelectNode(item.type)
                          onClose()
                        }}
                        className='w-full text-left px-4 py-2 text-sm hover:bg-accent flex items-center transition-colors'
                      >
                        <ItemIcon className='size-4 mr-2' />
                        {t(`nodeTypes.${item.type}`)}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
