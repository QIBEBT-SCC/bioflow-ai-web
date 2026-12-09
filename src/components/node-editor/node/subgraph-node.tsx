'use client'

import {
  type NodeProps,
  useReactFlow,
  useUpdateNodeInternals,
} from '@xyflow/react'
import { useTranslations } from 'next-intl'
import { memo, useEffect, useMemo } from 'react'
import { BaseNode } from '@/components/node-editor/node/base-node'
import { BatchItems } from '@/components/node-editor/node/batch-items'
import { colorSchemes } from '@/components/node-editor/node/color'
import { useReadOnly } from '@/components/node-editor/read-only-context'
import { useSubgraphNavigation } from '@/components/node-editor/subgraph-context'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { emptyInterface } from '@/lib/subgraph'
import type {
  SubgraphForeachConfig,
  WorkflowDefinition,
  WorkflowInterface,
} from '@/types/workflow'

function SubgraphInterfaceDetails({
  value,
  itemPortId,
  batch,
}: {
  value: WorkflowInterface
  itemPortId?: string
  batch: boolean
}) {
  const t = useTranslations('editor.subgraph')
  return (
    <div className='min-h-0 flex-1 space-y-6 overflow-y-auto px-4 pb-6'>
      {(['inputs', 'outputs'] as const).map((kind) => (
        <section key={kind} className='space-y-3'>
          <h3 className='font-semibold text-sm'>{t(kind)}</h3>
          {value[kind].length > 0 ? (
            <div className='space-y-2'>
              {value[kind].map((port) => {
                const portDescription =
                  kind === 'outputs' && batch
                    ? port.description
                      ? `${port.description} (${t('batch_output_description')})`
                      : t('batch_output_description')
                    : port.description
                return (
                  <div key={port.id} className='rounded-lg border p-3'>
                    <div className='font-medium text-sm'>
                      {port.name}
                      {kind === 'inputs' &&
                        batch &&
                        ` · ${t(port.id === itemPortId ? 'batch_item' : 'batch_shared')}`}
                      {kind === 'outputs' && batch && ` · ${t('batch_output')}`}
                    </div>
                    {portDescription && (
                      <p className='mt-1 text-xs leading-relaxed text-muted-foreground'>
                        {portDescription}
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          ) : (
            <p className='rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground'>
              {t('no_ports')}
            </p>
          )}
        </section>
      ))}
    </div>
  )
}

export const SubgraphNode = memo(function SubgraphNode({
  id,
  data,
}: NodeProps) {
  const t = useTranslations('editor.subgraph')
  const graph = data.workflow as WorkflowDefinition
  const iface = graph.interface ?? emptyInterface()
  const enter = useSubgraphNavigation()
  const readOnly = useReadOnly()
  const { updateNodeData } = useReactFlow()
  const updateInternals = useUpdateNodeInternals()
  const foreachConfig = data.foreach as SubgraphForeachConfig | undefined
  const runData = data.run_data as
    | {
        uid?: string
        run_uid?: string
        item_statistics?: Record<string, number>
      }
    | undefined
  const isBatch = Boolean(foreachConfig) || !!runData?.uid
  const itemPortId = foreachConfig?.input_port_id
  const portKey = JSON.stringify([iface, isBatch, itemPortId])

  // biome-ignore lint/correctness/useExhaustiveDependencies: React Flow must remeasure when the port schema changes.
  useEffect(() => {
    updateInternals(id)
  }, [id, portKey, updateInternals])

  const detailsContent = useMemo(
    () => (
      <SubgraphInterfaceDetails
        value={iface}
        itemPortId={itemPortId}
        batch={isBatch}
      />
    ),
    [iface, itemPortId, isBatch],
  )

  const batchItemLabel = t('batch_item')
  const batchSharedLabel = t('batch_shared')
  const batchOutputLabel = t('batch_output')
  const batchOutputDescription = t('batch_output_description')
  const handles = useMemo(
    () => ({
      inputs: iface.inputs.map((port) => ({
        name: port.id,
        label: isBatch
          ? `${port.name} · ${port.id === itemPortId ? batchItemLabel : batchSharedLabel}`
          : port.name,
        description: port.description,
      })),
      outputs: iface.outputs.map((port) => ({
        name: port.id,
        label: isBatch ? `${port.name} · ${batchOutputLabel}` : port.name,
        description: isBatch
          ? port.description
            ? `${port.description} (${batchOutputDescription})`
            : batchOutputDescription
          : port.description,
      })),
    }),
    [
      iface.inputs,
      iface.outputs,
      isBatch,
      itemPortId,
      batchItemLabel,
      batchSharedLabel,
      batchOutputLabel,
      batchOutputDescription,
    ],
  )

  const nodeUid = runData?.uid
  const runUid = runData?.run_uid
  const itemStatistics = runData?.item_statistics
  const enterLabel = t('enter')
  const viewDetailsLabel = t('view_details')
  const isBatchRun = Boolean(isBatch && nodeUid && runUid)
  const foreachToggleLabel = t('foreach_toggle')
  const foreachInputLabel = t('foreach_input')
  const foreachPatternLabel = t('foreach_pattern')
  const foreachPatternPlaceholder = t('foreach_pattern_placeholder')
  const nodeComponent = useMemo(
    () => (
      <div className='nodrag nowheel space-y-2 px-3'>
        {!readOnly && iface.inputs.length > 0 && (
          <div className='space-y-2 rounded-md border bg-muted/30 p-2'>
            <div className='flex items-center justify-between gap-2'>
              <Label
                htmlFor={`${id}-foreach-toggle`}
                className='text-xs font-medium'
              >
                {foreachToggleLabel}
              </Label>
              <Switch
                id={`${id}-foreach-toggle`}
                size='sm'
                checked={Boolean(foreachConfig)}
                onCheckedChange={(checked) =>
                  updateNodeData(id, {
                    foreach: checked
                      ? { input_port_id: iface.inputs[0].id, pattern: '' }
                      : undefined,
                  })
                }
              />
            </div>
            {foreachConfig && (
              <div className='space-y-2'>
                {iface.inputs.length > 1 && (
                  <div className='space-y-1'>
                    <Label
                      htmlFor={`${id}-foreach-port`}
                      className='text-xs text-muted-foreground'
                    >
                      {foreachInputLabel}
                    </Label>
                    <Select
                      value={foreachConfig.input_port_id}
                      onValueChange={(value) =>
                        updateNodeData(id, {
                          foreach: { ...foreachConfig, input_port_id: value },
                        })
                      }
                    >
                      <SelectTrigger
                        id={`${id}-foreach-port`}
                        className='h-8 w-full text-xs'
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {iface.inputs.map((port) => (
                          <SelectItem
                            key={port.id}
                            value={port.id}
                            className='text-xs'
                          >
                            {port.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className='space-y-1'>
                  <Label
                    htmlFor={`${id}-foreach-pattern`}
                    className='text-xs text-muted-foreground'
                  >
                    {foreachPatternLabel}
                  </Label>
                  <Input
                    id={`${id}-foreach-pattern`}
                    className='h-8 text-xs'
                    value={foreachConfig.pattern}
                    placeholder={foreachPatternPlaceholder}
                    onChange={(event) =>
                      updateNodeData(id, {
                        foreach: {
                          ...foreachConfig,
                          pattern: event.target.value,
                        },
                      })
                    }
                  />
                </div>
              </div>
            )}
          </div>
        )}
        {readOnly && foreachConfig?.pattern && (
          <div className='text-xs text-muted-foreground'>
            {foreachPatternLabel}:{' '}
            <code className='rounded bg-muted px-1'>
              {foreachConfig.pattern}
            </code>
          </div>
        )}
        {isBatchRun && nodeUid && runUid ? (
          <BatchItems
            nodeUid={nodeUid}
            runUid={runUid}
            counts={itemStatistics}
          />
        ) : (
          <Button
            variant='outline'
            className='w-full'
            onClick={() => enter(id)}
          >
            {readOnly
              ? viewDetailsLabel
              : `${enterLabel} · ${graph.nodes.length}`}
          </Button>
        )}
      </div>
    ),
    [
      readOnly,
      iface.inputs,
      id,
      foreachToggleLabel,
      foreachConfig,
      updateNodeData,
      foreachInputLabel,
      foreachPatternLabel,
      foreachPatternPlaceholder,
      isBatchRun,
      nodeUid,
      runUid,
      itemStatistics,
      enter,
      enterLabel,
      viewDetailsLabel,
      graph.nodes.length,
    ],
  )

  return (
    <BaseNode
      title={String(data.name || t('title'))}
      description={
        isBatch ? t('batch_description') : String(data.description || '')
      }
      detailsContent={detailsContent}
      color={colorSchemes.blue}
      handles={handles}
      nodeComponent={nodeComponent}
    />
  )
})
