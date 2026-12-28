'use client'

import { cn } from 'cn'
import {
  FileArchiveIcon,
  RefreshCwIcon,
  UploadCloudIcon,
  XIcon,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { type DragEvent, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

interface PackageFileDropzoneProps {
  file?: File
  accept?: string
  title: string
  hint: string
  disabled?: boolean
  onSelect: (file?: File) => void
}

export function PackageFileDropzone({
  file,
  accept = '.bflow.zip,.zip',
  title,
  hint,
  disabled = false,
  onSelect,
}: PackageFileDropzoneProps) {
  const t = useTranslations('WorkflowPackage')
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const handleDrop = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault()
    setDragging(false)
    if (disabled) return
    const dropped = event.dataTransfer.files?.[0]
    if (dropped) onSelect(dropped)
  }

  return (
    <div>
      <input
        ref={inputRef}
        type='file'
        accept={accept}
        disabled={disabled}
        aria-label={title}
        className='hidden'
        onChange={(event) => {
          const picked = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (picked) onSelect(picked)
        }}
      />
      {file ? (
        <div className='flex items-center gap-3 rounded-xl border bg-card px-4 py-3 shadow-xs'>
          <div className='flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary'>
            <FileArchiveIcon className='size-5' />
          </div>
          <div className='min-w-0 flex-1'>
            <p className='truncate text-sm font-medium' title={file.name}>
              {file.name}
            </p>
            <p className='text-xs text-muted-foreground tabular-nums'>
              {formatFileSize(file.size)}
            </p>
          </div>
          <div className='flex shrink-0 items-center gap-1.5'>
            <Button
              type='button'
              variant='outline'
              size='sm'
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
            >
              <RefreshCwIcon className='size-3.5' />
              {t('changeFile')}
            </Button>
            <Button
              type='button'
              variant='ghost'
              size='icon-sm'
              disabled={disabled}
              aria-label={t('clearFile')}
              onClick={() => onSelect(undefined)}
            >
              <XIcon className='size-4' />
            </Button>
          </div>
        </div>
      ) : (
        <button
          type='button'
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => {
            event.preventDefault()
            if (!disabled) setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={cn(
            'flex w-full flex-col items-center justify-center gap-2.5 rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors',
            dragging
              ? 'border-primary bg-primary/5'
              : 'border-border bg-muted/20 hover:border-primary/40 hover:bg-muted/40',
            disabled && 'cursor-not-allowed opacity-50',
          )}
        >
          <div className='flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary'>
            <UploadCloudIcon className='size-5' />
          </div>
          <div className='space-y-1'>
            <p className='text-sm font-medium text-foreground'>{title}</p>
            <p className='text-xs text-muted-foreground'>{hint}</p>
          </div>
        </button>
      )}
    </div>
  )
}
