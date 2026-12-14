'use client'

import {
  ChevronDownIcon,
  ContainerIcon,
  DatabaseIcon,
  DownloadIcon,
  FolderIcon,
  HardDriveIcon,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { ApprovalFeedback } from '@/components/chat/plan-approval'
import { Markdown } from '@/components/markdown'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemFooter,
  ItemMedia,
  ItemTitle,
} from '@/components/ui/item'
import type { AgentInterrupt } from '@/types/agent'

interface BioDbDownloadApprovalProps
  extends React.ComponentProps<typeof ApprovalFeedback> {
  payload: AgentInterrupt
}

function stringField(payload: AgentInterrupt, key: string) {
  const value = payload[key]
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

function stringListField(payload: AgentInterrupt, key: string) {
  const value = payload[key]
  if (!Array.isArray(value)) return []
  return value.filter(
    (item): item is string =>
      typeof item === 'string' && item.trim().length > 0,
  )
}

export function BioDbDownloadApproval({
  payload,
  ...feedbackProps
}: BioDbDownloadApprovalProps) {
  const t = useTranslations('Chat.biodb_approval')
  const name = stringField(payload, 'name') ?? t('unknown_name')
  const description = stringField(payload, 'description')
  const localPath = stringField(payload, 'path')
  const isLocalRegister = Boolean(localPath)
  const localSize = stringField(payload, 'size') ?? t('unknown_value')
  const lastUpdate = stringField(payload, 'last_update')
  const verificationSummary = stringField(payload, 'verification_summary')
  const downloadSize =
    stringField(payload, 'estimated_download_size') ?? t('unknown_value')
  const diskSize =
    stringField(payload, 'estimated_disk_size') ?? t('unknown_value')
  const diskFree = stringField(payload, 'disk_free') ?? t('unknown_value')
  const image = stringField(payload, 'image')
  const strategy = stringField(payload, 'download_strategy')
  const sourceUrls = stringListField(payload, 'source_urls')

  return (
    <Collapsible defaultOpen asChild>
      <Item
        variant='outline'
        size='sm'
        className='min-w-0 rounded-xl bg-card shadow-xs'
      >
        <ItemMedia variant='icon' className='text-primary'>
          <DatabaseIcon />
        </ItemMedia>
        <ItemContent className='min-w-0'>
          <ItemTitle className='flex flex-wrap items-center gap-2'>
            <span>{isLocalRegister ? t('register_title') : t('title')}</span>
            <Badge variant='secondary' className='font-mono text-xs'>
              {name}
            </Badge>
          </ItemTitle>
          <ItemDescription className='line-clamp-none'>
            {description ??
              (isLocalRegister ? t('register_prompt') : t('prompt'))}
          </ItemDescription>
        </ItemContent>
        <ItemActions className='self-start'>
          <CollapsibleTrigger asChild>
            <Button
              variant='ghost'
              size='icon-sm'
              className='group/biodb-toggle'
              aria-label={t('toggle_details')}
            >
              <ChevronDownIcon className='transition-transform group-data-[state=open]/biodb-toggle:rotate-180' />
            </Button>
          </CollapsibleTrigger>
        </ItemActions>
        <CollapsibleContent className='w-full min-w-0 basis-full space-y-3'>
          {isLocalRegister ? (
            <div className='space-y-3 rounded-lg border bg-background p-3 text-xs'>
              {localPath && (
                <div className='flex items-start gap-2'>
                  <FolderIcon className='mt-0.5 size-3.5 shrink-0 text-muted-foreground' />
                  <div className='min-w-0'>
                    <div className='text-muted-foreground'>
                      {t('local_path')}
                    </div>
                    <code className='font-mono break-all text-foreground'>
                      {localPath}
                    </code>
                  </div>
                </div>
              )}
              <div className='flex flex-wrap gap-6'>
                <div>
                  <span className='mr-1.5 text-muted-foreground'>
                    {t('size')}:
                  </span>
                  <span className='font-medium tabular-nums'>{localSize}</span>
                </div>
                {lastUpdate && (
                  <div>
                    <span className='mr-1.5 text-muted-foreground'>
                      {t('last_update')}:
                    </span>
                    <span className='font-medium tabular-nums'>
                      {lastUpdate}
                    </span>
                  </div>
                )}
              </div>
              {verificationSummary && (
                <div className='space-y-1'>
                  <div className='font-medium text-muted-foreground'>
                    {t('verification')}
                  </div>
                  <Markdown className='text-xs leading-relaxed'>
                    {verificationSummary}
                  </Markdown>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className='grid grid-cols-1 gap-2 rounded-lg border bg-background p-3 text-xs sm:grid-cols-3'>
                <div className='flex items-center gap-2'>
                  <DownloadIcon className='size-3.5 shrink-0 text-muted-foreground' />
                  <div className='min-w-0'>
                    <div className='text-muted-foreground'>
                      {t('estimated_download')}
                    </div>
                    <div className='truncate font-medium tabular-nums'>
                      {downloadSize}
                    </div>
                  </div>
                </div>
                <div className='flex items-center gap-2'>
                  <DatabaseIcon className='size-3.5 shrink-0 text-muted-foreground' />
                  <div className='min-w-0'>
                    <div className='text-muted-foreground'>
                      {t('estimated_disk')}
                    </div>
                    <div className='truncate font-medium tabular-nums'>
                      {diskSize}
                    </div>
                  </div>
                </div>
                <div className='flex items-center gap-2'>
                  <HardDriveIcon className='size-3.5 shrink-0 text-muted-foreground' />
                  <div className='min-w-0'>
                    <div className='text-muted-foreground'>
                      {t('available_disk')}
                    </div>
                    <div className='truncate font-medium tabular-nums'>
                      {diskFree}
                    </div>
                  </div>
                </div>
              </div>

              {(image || sourceUrls.length > 0 || strategy) && (
                <div className='max-h-[min(40vh,20rem)] space-y-3 overflow-y-auto rounded-lg border bg-background p-3 text-xs'>
                  {image && (
                    <div className='flex items-center gap-2'>
                      <ContainerIcon className='size-3.5 shrink-0 text-muted-foreground' />
                      <span className='text-muted-foreground'>
                        {t('image')}:
                      </span>
                      <code className='truncate font-mono'>{image}</code>
                    </div>
                  )}
                  {sourceUrls.length > 0 && (
                    <div className='space-y-1'>
                      <div className='font-medium text-muted-foreground'>
                        {t('sources')}
                      </div>
                      <ul className='space-y-1 font-mono text-[11px] break-all text-foreground/90'>
                        {sourceUrls.map((url) => (
                          <li key={url}>{url}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {strategy && (
                    <div className='space-y-1'>
                      <div className='font-medium text-muted-foreground'>
                        {t('strategy')}
                      </div>
                      <Markdown className='text-xs leading-relaxed'>
                        {strategy}
                      </Markdown>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </CollapsibleContent>
        <ItemFooter className='min-w-0 flex-col items-stretch'>
          <ApprovalFeedback {...feedbackProps} />
        </ItemFooter>
      </Item>
    </Collapsible>
  )
}
