'use client'

import { useNodeConnections, useReactFlow } from '@xyflow/react'
import { PlusIcon, Trash2Icon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import type { SwitchCase, SwitchConfig, SwitchOperator } from '@/types/workflow'

const operators: SwitchOperator[] = ['eq', 'ne', 'gt', 'gte', 'lt', 'lte']

function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: readonly T[]
  onChange: (value: T) => void
}) {
  const t = useTranslations('editor.branch')
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className='w-full'>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((key) => (
          <SelectItem key={key} value={key}>
            {t(String(key))}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function CaseFields({
  item,
  mode,
  isText,
  last,
  connected,
  change,
  remove,
}: {
  item: SwitchCase
  mode: SwitchConfig['mode']
  isText: boolean
  last: boolean
  connected: boolean
  change: (patch: Partial<SwitchCase>) => void
  remove?: () => void
}) {
  const t = useTranslations('editor.branch')
  const ops = isText ? operators.slice(0, 2) : operators
  const op = item.when?.op ?? 'eq'
  const value = item.when?.value ?? (isText ? '' : 0)
  function selectOperator(next: SwitchOperator | 'default') {
    change(
      next === 'default'
        ? { default: true, when: null }
        : { default: false, when: { op: next, value } },
    )
  }
  return (
    <fieldset aria-label={item.id} className='space-y-2 rounded-lg border p-3'>
      <div className='flex items-center gap-2'>
        <code className='max-w-32 truncate text-xs' title={item.id}>
          {item.id}
        </code>
        <Input
          aria-label={t('label')}
          placeholder={
            item.id === 'yes' || item.id === 'no' ? t(item.id) : t('label')
          }
          value={item.label ?? ''}
          onChange={(e) => change({ label: e.target.value })}
        />
        <Button
          type='button'
          variant='ghost'
          size='icon-sm'
          disabled={!remove || connected}
          aria-label={t('remove', { id: item.id })}
          onClick={remove}
        >
          <Trash2Icon />
        </Button>
      </div>
      {mode === 'llm' ? (
        <Textarea
          aria-label={t('criteria')}
          placeholder={t('criteria')}
          value={item.description ?? ''}
          onChange={(e) => change({ description: e.target.value })}
        />
      ) : (
        <div className='flex gap-2'>
          <Choice<SwitchOperator | 'default'>
            label={t('operator')}
            options={last ? [...ops, 'default'] : ops}
            value={item.default ? 'default' : ops.includes(op) ? op : 'eq'}
            onChange={selectOperator}
          />
          {!item.default && (
            <Input
              type={isText ? 'text' : 'number'}
              step={isText ? undefined : 'any'}
              aria-label={t('operand')}
              value={value}
              onChange={(e) => change({ when: { op, value: e.target.value } })}
            />
          )}
        </div>
      )}
      {connected && (
        <p className='text-xs text-muted-foreground'>{t('connected')}</p>
      )}
    </fieldset>
  )
}

function nextId(cases: SwitchCase[]) {
  let index = cases.length + 1
  while (cases.some((item) => item.id === `branch_${index}`)) index++
  return `branch_${index}`
}

export function SwitchDialog({
  id,
  config,
  close,
}: {
  id: string
  config: SwitchConfig
  close: () => void
}) {
  const t = useTranslations('editor.branch')
  const { updateNodeData } = useReactFlow()
  const connections = useNodeConnections({ id })
  const rule = config.mode === 'rule' ? config.rule : null
  const [mode, setMode] = useState(config.mode)
  const [kind, setKind] = useState(rule?.kind ?? 'file_count')
  const [valueType, setValueType] = useState(
    rule?.kind === 'value' ? rule.value_type : 'number',
  )
  const [patterns, setPatterns] = useState(
    rule?.kind === 'file_count'
      ? rule.patterns.join('\n')
      : '*.fa\n*.fasta\n*.fna',
  )
  const [prompt, setPrompt] = useState(
    config.mode === 'llm' ? config.prompt : '',
  )
  const [role, setRole] = useState(
    config.mode === 'llm' ? config.model_role : 'agent',
  )
  const [cases, setCases] = useState(() =>
    config.cases.map((item, index) => {
      if (config.mode === 'rule') return item
      return index === config.cases.length - 1
        ? { ...item, default: true }
        : {
            ...item,
            when: { op: 'gte' as const, value: config.cases.length - index },
          }
    }),
  )
  const [newId, setNewId] = useState('')
  const suggested = nextId(cases)
  const caseId = newId || suggested
  const invalidId =
    !/^[a-z][a-z0-9_]{0,63}$/.test(caseId) ||
    ['log', 'workdir'].includes(caseId) ||
    cases.some((item) => item.id === caseId)
  const isText = kind === 'value' && valueType === 'string'
  const globs = [
    ...new Set(
      patterns
        .split('\n')
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ].sort()
  const removesValue =
    (mode !== 'rule' || kind !== 'value') &&
    connections.some((c) => c.targetHandle === `${id}-in-value`)
  const invalidPatterns =
    mode === 'rule' &&
    kind === 'file_count' &&
    (!globs.length ||
      globs.some(
        (glob) =>
          /^(?:\/|[a-z]:)/i.test(glob) ||
          glob.includes('\\') ||
          glob.split('/').includes('..') ||
          !glob.split('/').some((part) => part && part !== '.'),
      ))
  const invalidNumber =
    mode === 'rule' &&
    !isText &&
    cases.some(
      (item) =>
        !item.default &&
        (!String(item.when?.value ?? '').trim() ||
          !Number.isFinite(Number(item.when?.value))),
    )
  const error = removesValue
    ? 'disconnectValue'
    : invalidPatterns
      ? 'invalidPatterns'
      : invalidNumber
        ? 'invalidNumber'
        : null

  function changeCase(index: number, patch: Partial<SwitchCase>) {
    setCases(
      cases.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    )
  }

  function addCase() {
    const next = cases.slice()
    const newCase: SwitchCase = {
      id: caseId,
      when: { op: 'eq', value: isText ? caseId : 1 },
    }
    if (mode === 'rule' && next.at(-1)?.default) {
      next.splice(next.length - 1, 0, newCase)
    } else {
      const last = next.at(-1)
      if (last?.default) {
        next[next.length - 1] = {
          ...last,
          default: false,
          when: last.when ?? { op: 'eq', value: isText ? last.id : 0 },
        }
      }
      next.push(newCase)
    }
    setCases(next)
    setNewId('')
  }

  function save() {
    const choices = cases.map(({ id, label, description }) => ({
      id,
      label,
      description,
    }))
    const data: SwitchConfig =
      mode === 'llm'
        ? { mode, prompt: prompt.trim(), model_role: role, cases: choices }
        : {
            mode,
            rule:
              kind === 'file_count'
                ? { kind, patterns: globs }
                : { kind, value_type: valueType },
            cases: choices.map((choice, i) => {
              const item = cases[i]
              if (!item.when) return { ...choice, default: true }
              const { op, value } = item.when
              return {
                ...choice,
                when: {
                  op: isText && op !== 'ne' ? 'eq' : op,
                  value: isText ? String(value) : Number(value),
                },
              }
            }),
          }
    updateNodeData(id, data, { replace: true })
    close()
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <DialogContent
        showCloseButton={false}
        className='nodrag nopan nowheel flex max-h-[85vh] flex-col sm:max-w-xl'
      >
        <DialogHeader>
          <DialogTitle>{t('switchTitle')}</DialogTitle>
          <DialogDescription>
            {t(mode === 'rule' ? 'ruleHint' : 'aiHint')}
          </DialogDescription>
        </DialogHeader>
        <div className='min-h-0 space-y-4 overflow-y-auto px-1 py-1'>
          <div className='flex flex-wrap gap-3'>
            <div className='flex-1 space-y-1.5'>
              <Label>{t('mode')}</Label>
              <Choice
                label={t('mode')}
                value={mode}
                options={['rule', 'llm']}
                onChange={setMode}
              />
            </div>
            {mode === 'llm' ? (
              <div className='flex-1 space-y-1.5'>
                <Label>{t('role')}</Label>
                <Choice
                  label={t('role')}
                  value={role}
                  options={['agent', 'simple']}
                  onChange={setRole}
                />
              </div>
            ) : (
              <>
                <div className='flex-1 space-y-1.5'>
                  <Label>{t('observe')}</Label>
                  <Choice
                    label={t('observe')}
                    value={kind}
                    options={['file_count', 'value']}
                    onChange={setKind}
                  />
                </div>
                {kind === 'value' && (
                  <div className='flex-1 space-y-1.5'>
                    <Label>{t('type')}</Label>
                    <Choice
                      label={t('type')}
                      value={valueType}
                      options={['number', 'string']}
                      onChange={setValueType}
                    />
                  </div>
                )}
              </>
            )}
          </div>
          {mode === 'llm' ? (
            <Label className='grid gap-2'>
              {t('prompt')}
              <Textarea
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
              />
            </Label>
          ) : (
            kind === 'file_count' && (
              <Label className='grid gap-2'>
                {t('patterns')}
                <Textarea
                  className='font-mono'
                  rows={3}
                  value={patterns}
                  onChange={(e) => setPatterns(e.target.value)}
                />
              </Label>
            )
          )}
          <div className='space-y-2'>
            <h3 className='text-sm font-medium'>{t('branches')}</h3>
            {cases.map((item, index) => (
              <CaseFields
                key={item.id}
                item={item}
                mode={mode}
                isText={isText}
                last={index === cases.length - 1}
                connected={connections.some(
                  (c) => c.sourceHandle === `${id}-out-${item.id}`,
                )}
                change={(patch) => changeCase(index, patch)}
                remove={
                  cases.length > 2
                    ? () => setCases(cases.filter((c) => c !== item))
                    : undefined
                }
              />
            ))}
            <div className='flex gap-2'>
              <Input
                aria-label={t('newId')}
                placeholder={t('newIdHint', { id: suggested })}
                className='font-mono'
                value={newId}
                onChange={(e) => setNewId(e.target.value)}
              />
              <Button
                type='button'
                variant='outline'
                disabled={invalidId}
                onClick={addCase}
              >
                <PlusIcon />
                {t('add')}
              </Button>
            </div>
            {invalidId && (
              <p role='alert' className='text-xs text-destructive'>
                {t('invalidId')}
              </p>
            )}
          </div>
        </div>
        {error && (
          <p role='alert' className='text-sm text-destructive'>
            {t(error)}
          </p>
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant='outline'>{t('cancel')}</Button>
          </DialogClose>
          <Button
            disabled={!!error || (mode === 'llm' && !prompt.trim())}
            onClick={save}
          >
            {t('save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
