'use client'

import { type NodeProps, useReactFlow } from '@xyflow/react'
import { useTranslations } from 'next-intl'
import { memo } from 'react'
import { BaseNode } from '@/components/node-editor/node/base-node'
import { colorSchemes } from '@/components/node-editor/node/color'
import { useReadOnly } from '@/components/node-editor/read-only-context'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { NodeRunDataV2 } from '@/types/workflow-v2'

export const MergeNode = memo(function MergeNode({ id, data }: NodeProps) {
  const t = useTranslations('editor.branch')
  const readOnly = useReadOnly()
  const { updateNodeData } = useReactFlow()
  const kind = (data.output_kind ?? 'any') as 'any' | 'file' | 'directory'
  const control = (data.run_data as NodeRunDataV2 | undefined)?.control
  return (
    <BaseNode
      title={t('mergeTitle')}
      description={t('mergeDescription')}
      color={colorSchemes.orange}
      handles={{
        inputs: [
          {
            name: 'candidates',
            label: t('candidates'),
            description: t('mergeDescription'),
          },
        ],
        outputs: [{ name: 'path', label: t('path'), description: t('path') }],
      }}
      nodeComponent={
        <div className='space-y-2 px-4 text-xs'>
          <div className='flex items-center justify-between gap-2'>
            <span className='text-muted-foreground'>{t('kind')}</span>
            {readOnly ? (
              t(kind)
            ) : (
              <Select
                value={kind}
                onValueChange={(output_kind) =>
                  updateNodeData(id, { output_kind })
                }
              >
                <SelectTrigger
                  className='nodrag'
                  size='sm'
                  aria-label={t('kind')}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(['any', 'file', 'directory'] as const).map((key) => (
                    <SelectItem key={key} value={key}>
                      {t(key)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
          {control?.selected_handle && (
            <p className='truncate' title={control.selected_source_uid}>
              {t('source', { handle: control.selected_handle })}{' '}
              <span className='font-mono text-muted-foreground'>
                {control.selected_source_uid}
              </span>
            </p>
          )}
        </div>
      }
    />
  )
})
