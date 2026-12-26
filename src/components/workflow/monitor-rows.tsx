'use client'

import { type ReactNode, useState } from 'react'

// Keep the full scroll height but mount only the viewport and a few rows on either side.
const OVERSCAN = 5

export function MonitorRows<T extends { uid: string }>({
  items,
  height,
  rowHeight,
  renderRow,
  header,
  minWidth,
}: {
  items: T[]
  height: number
  rowHeight: number
  renderRow: (item: T) => ReactNode
  header?: ReactNode
  minWidth?: number
}) {
  const [offset, setOffset] = useState(0)
  const count = Math.ceil(height / rowHeight)
  const first = Math.min(offset, Math.max(0, items.length - count))
  const start = Math.max(0, first - OVERSCAN)
  const end = Math.min(items.length, first + count + OVERSCAN)
  return (
    <div
      className='overflow-auto overscroll-contain'
      style={{ maxHeight: height }}
      onScroll={(event) =>
        setOffset(Math.floor(event.currentTarget.scrollTop / rowHeight))
      }
    >
      <div style={{ minWidth }}>
        {header}
        <div
          style={{
            paddingTop: start * rowHeight,
            paddingBottom: (items.length - end) * rowHeight,
          }}
        >
          {items.slice(start, end).map((item) => (
            <div key={item.uid} style={{ height: rowHeight }}>
              {renderRow(item)}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
