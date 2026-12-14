'use client'

import { cn } from 'cn'
import { DatabaseIcon, Loader2Icon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { type FormEvent, useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Item,
  ItemContent,
  ItemFooter,
  ItemMedia,
  ItemTitle,
} from '@/components/ui/item'
import type { AgentInterrupt } from '@/types/agent'

interface BioDbAcquisitionChoiceProps {
  payload: AgentInterrupt
  isPending: boolean
  onSubmit: (response: string) => void
}

function stringField(payload: AgentInterrupt, key: string) {
  const value = payload[key]
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

export function BioDbAcquisitionChoice({
  payload,
  isPending,
  onSubmit,
}: BioDbAcquisitionChoiceProps) {
  const t = useTranslations('Chat.biodb_choice')
  const radioName = useId()
  const [mode, setMode] = useState<'download' | 'custom'>('download')
  const [customText, setCustomText] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const name = stringField(payload, 'name') ?? t('unknown_name')
  const description = stringField(payload, 'description')
  const query = stringField(payload, 'query')
  const canSubmit =
    !isPending && (mode === 'download' || customText.trim().length > 0)

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canSubmit) return
    onSubmit(mode === 'download' ? t('download_option') : customText.trim())
  }

  return (
    <form onSubmit={handleSubmit} className='w-full min-w-0'>
      <Item
        variant='outline'
        size='sm'
        className='min-w-0 rounded-xl bg-card shadow-xs'
      >
        <ItemMedia variant='icon' className='text-primary'>
          <DatabaseIcon />
        </ItemMedia>
        <ItemContent className='min-w-0 gap-2'>
          <ItemTitle>{t('title')}</ItemTitle>
          {query && (
            <p className='whitespace-pre-wrap text-sm leading-relaxed text-foreground'>
              {query}
            </p>
          )}
          <ul className='list-disc space-y-1 pl-5 text-xs text-muted-foreground'>
            <li>
              <span>{t('name_label')}</span>
              <code className='font-mono text-foreground'>{name}</code>
            </li>
            {description && (
              <li>
                <span>{t('description_label')}</span>
                <span className='text-foreground/90'>{description}</span>
              </li>
            )}
          </ul>

          <div
            role='radiogroup'
            aria-label={t('title')}
            className='mt-1 grid min-w-0 gap-2.5'
          >
            <label
              className={cn(
                'flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm transition-colors has-[>input:focus-visible]:border-ring has-[>input:focus-visible]:ring-3 has-[>input:focus-visible]:ring-ring/50 hover:bg-muted/50 has-[>input:disabled]:cursor-not-allowed has-[>input:disabled]:opacity-50',
                mode === 'download' && 'border-primary/40 bg-muted',
              )}
            >
              <input
                type='radio'
                name={radioName}
                value='download'
                checked={mode === 'download'}
                disabled={isPending}
                onChange={() => setMode('download')}
                className='sr-only'
              />
              <span
                aria-hidden='true'
                className={cn(
                  'flex size-4 shrink-0 items-center justify-center rounded-full border border-input',
                  mode === 'download' &&
                    'border-primary bg-primary text-primary-foreground',
                )}
              >
                {mode === 'download' && (
                  <span className='size-2 rounded-full bg-primary-foreground' />
                )}
              </span>
              <span className='min-w-0 flex-1 font-medium'>
                {t('download_option')}
              </span>
            </label>

            <div
              className={cn(
                'flex min-w-0 flex-col gap-2.5 rounded-lg border border-input bg-background p-3.5 transition-colors',
                mode === 'custom' && 'border-primary/40 bg-muted',
              )}
            >
              <label className='flex w-full cursor-pointer items-center gap-3 text-sm has-[>input:disabled]:cursor-not-allowed has-[>input:disabled]:opacity-50'>
                <input
                  type='radio'
                  name={radioName}
                  value='custom'
                  checked={mode === 'custom'}
                  disabled={isPending}
                  onChange={() => {
                    setMode('custom')
                    inputRef.current?.focus()
                  }}
                  className='sr-only'
                />
                <span
                  aria-hidden='true'
                  className={cn(
                    'flex size-4 shrink-0 items-center justify-center rounded-full border border-input',
                    mode === 'custom' &&
                      'border-primary bg-primary text-primary-foreground',
                  )}
                >
                  {mode === 'custom' && (
                    <span className='size-2 rounded-full bg-primary-foreground' />
                  )}
                </span>
                <span className='min-w-0 flex-1 font-medium'>
                  {t('custom_option')}
                </span>
              </label>

              <Input
                ref={inputRef}
                value={customText}
                disabled={isPending}
                aria-label={t('custom_placeholder')}
                placeholder={t('custom_placeholder')}
                className='bg-background'
                onFocus={() => setMode('custom')}
                onChange={(event) => {
                  setMode('custom')
                  setCustomText(event.target.value)
                }}
              />
            </div>
          </div>
        </ItemContent>
        <ItemFooter className='justify-end'>
          <Button type='submit' size='sm' disabled={!canSubmit}>
            {isPending && <Loader2Icon className='animate-spin' />}
            {t('submit')}
          </Button>
        </ItemFooter>
      </Item>
    </form>
  )
}
