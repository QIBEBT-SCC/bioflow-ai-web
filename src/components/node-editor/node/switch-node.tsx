'use client'

import { type NodeProps, useUpdateNodeInternals } from '@xyflow/react'
import { PencilIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { memo, useEffect, useState } from 'react'
import { BaseNode } from '@/components/node-editor/node/base-node'
import { colorSchemes } from '@/components/node-editor/node/color'
import { SwitchDialog } from '@/components/node-editor/node/switch-dialog'
import { useReadOnly } from '@/components/node-editor/read-only-context'
import { Button } from '@/components/ui/button'
import type { SwitchConfig } from '@/types/workflow'
import type { NodeRunDataV2 } from '@/types/workflow-v2'

export const SwitchNode = memo(function SwitchNode({ id, data }: NodeProps) {
  const t = useTranslations('editor.branch')
  const readOnly = useReadOnly()
  const [editing, setEditing] = useState(false)
  const config = data as SwitchConfig
  const control = (data.run_data as NodeRunDataV2 | undefined)?.control
  const valueInput = config.mode === 'rule' && config.rule.kind === 'value'
  const inputs = [{ name: 'path', label: t('path'), description: t('path') }]
  if (valueInput)
    inputs.push({ name: 'value', label: t('value'), description: t('value') })
  const outputs = config.cases.map((item) => ({
    name: item.id,
    label:
      item.label ||
      (item.id === 'yes' || item.id === 'no' ? t(item.id) : item.id),
    description: item.description || item.id,
  }))
  const summary =
    config.mode === 'llm'
      ? t('aiSummary', { role: t(config.model_role) })
      : config.rule.kind === 'file_count'
        ? t('countSummary', { patterns: config.rule.patterns.join(', ') })
        : t('valueSummary', { type: t(config.rule.value_type) })
  const updateInternals = useUpdateNodeInternals()
  const portKey = outputs.map((output) => output.name).join(',')
  // biome-ignore lint/correctness/useExhaustiveDependencies: React Flow measures handles after the port list changes.
  useEffect(() => {
    updateInternals(id)
  }, [id, updateInternals, portKey, valueInput])
  return (
    <BaseNode
      title={t('switchTitle')}
      description={t('switchDescription')}
      handles={{ inputs, outputs }}
      color={colorSchemes.cyan}
      nodeComponent={
        <div className='space-y-2 px-4 text-xs'>
          <div className='flex items-center gap-2'>
            <span
              className='flex-1 truncate text-muted-foreground'
              title={summary}
            >
              {summary}
            </span>
            {!readOnly && (
              <Button
                type='button'
                size='sm'
                variant='outline'
                className='nodrag'
                onClick={() => setEditing(true)}
              >
                <PencilIcon />
                {t('edit')}
              </Button>
            )}
          </div>
          {control?.observed_value != null && (
            <p
              className='line-clamp-3 wrap-anywhere'
              title={String(control.observed_value)}
            >
              {t('observed', { value: String(control.observed_value) })}
            </p>
          )}
          {control?.reason && <p className='wrap-anywhere'>{control.reason}</p>}
          {editing && (
            <SwitchDialog
              id={id}
              config={config}
              close={() => setEditing(false)}
            />
          )}
        </div>
      }
    />
  )
})
