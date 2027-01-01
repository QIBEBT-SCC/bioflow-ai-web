'use client'

import { cn } from 'cn'
import { ImageOffIcon } from 'lucide-react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { getMessageFileUrl } from '@/app/actions/agent'
import { Button } from '@/components/ui/button'
import type { AgentFileReferencePart } from '@/types/agent'

function Thumbnail({ src, wide }: { src: string; wide: boolean }) {
  const t = useTranslations('Chat.files')
  const [failed, setFailed] = useState(false)
  if (failed) {
    return (
      <span className='flex size-full min-h-24 flex-col items-center justify-center gap-1 text-muted-foreground text-xs'>
        <ImageOffIcon className='size-5' />
        {t('thumbnail_failed')}
      </span>
    )
  }
  return (
    <Image
      src={src}
      alt=''
      width={640}
      height={480}
      unoptimized
      loading='lazy'
      onError={() => setFailed(true)}
      className={cn(
        'w-full object-contain',
        wide ? 'h-auto max-h-[300px]' : 'h-full',
      )}
    />
  )
}

export function MessageImageGallery({
  projectId,
  messageUid,
  images,
  onOpen,
}: {
  projectId: string
  messageUid: string
  images: AgentFileReferencePart[]
  onOpen: (file: AgentFileReferencePart) => void
}) {
  const t = useTranslations('Chat.files')
  const [expanded, setExpanded] = useState(false)
  return (
    <div className='grid w-full grid-cols-2 gap-2'>
      {(expanded ? images : images.slice(0, 4)).map((file, index) => {
        const wide = index === 0 && (images.length === 1 || images.length === 3)
        return (
          <div
            key={file.id}
            className={cn('relative min-w-0', wide && 'col-span-2')}
          >
            <button
              type='button'
              onClick={() => onOpen(file)}
              title={file.filename}
              className='block w-full cursor-zoom-in overflow-hidden rounded-lg border bg-card text-left hover:border-primary focus-visible:ring-2 focus-visible:ring-ring'
            >
              <span
                className={cn('block bg-muted/30', !wide && 'aspect-[4/3]')}
              >
                <Thumbnail
                  src={getMessageFileUrl(
                    projectId,
                    messageUid,
                    file.id,
                    'thumbnail',
                  )}
                  wide={wide}
                />
              </span>
              <span className='block truncate px-2 py-1.5 text-muted-foreground text-xs'>
                {file.label || file.filename}
              </span>
            </button>
            {!expanded && index === 3 && images.length > 4 && (
              <Button
                className='absolute right-2 bottom-9 rounded-full shadow-sm'
                variant='secondary'
                size='sm'
                aria-label={t('show_all', { count: images.length })}
                onClick={() => setExpanded(true)}
              >
                +{images.length - 4}
              </Button>
            )}
          </div>
        )
      })}
    </div>
  )
}
