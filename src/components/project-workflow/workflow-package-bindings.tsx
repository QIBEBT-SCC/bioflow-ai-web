import {
  AlertTriangleIcon,
  ChevronDownIcon,
  DatabaseIcon,
  DnaIcon,
  SlidersHorizontalIcon,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Badge } from '@/components/ui/badge'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { Bindings } from '@/lib/workflow-package-bindings'
import type { ImportReview } from '@/types/workflow-package'

function ScopedInput({
  source,
  value,
  onChange,
  required,
}: {
  source: string
  value?: string
  onChange: (value: string) => void
  required?: boolean
}) {
  const t = useTranslations('WorkflowPackage')
  const prefix = source.slice(0, source.indexOf(':') + 1)
  return (
    <div className='flex min-w-0 items-center overflow-hidden rounded-md border border-input bg-background shadow-xs transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50'>
      <code className='shrink-0 select-none border-r bg-muted/50 px-2.5 py-2 font-mono text-xs text-muted-foreground'>
        {prefix}
      </code>
      <Input
        aria-label={t(required ? 'rename' : 'remap', { ref: source })}
        required={required}
        className='h-9 min-w-0 flex-1 rounded-none border-0 bg-transparent shadow-none focus-visible:ring-0'
        value={value?.slice(prefix.length) ?? ''}
        placeholder={required ? t('newName') : source.slice(prefix.length)}
        onChange={(event) => {
          const name = event.target.value
          onChange(name && !name.startsWith(prefix) ? prefix + name : name)
        }}
      />
    </div>
  )
}

export function WorkflowPackageBindings({
  review,
  value,
  onChange,
}: {
  review: ImportReview
  value: Bindings
  onChange: (bindings: Bindings) => void
}) {
  const t = useTranslations('WorkflowPackage')
  const conflicts = Object.entries(review.mark_conflicts)
  const inputs = [
    ...new Set(
      review.input_requirements
        .filter((input) => input.kind !== 'genome')
        .map((input) => input.ref),
    ),
  ]
  const genomes = review.input_requirements.filter(
    (input) => input.kind === 'genome',
  )
  const update = (
    field: 'mark_renames' | 'input_bindings',
    ref: string,
    target: string,
  ) => {
    const mapping = { ...value[field] }
    if (target) mapping[ref] = target
    else delete mapping[ref]
    onChange({ ...value, [field]: mapping })
  }

  return (
    <div className='space-y-4'>
      {review.database_bindings.length > 0 && (
        <section className='space-y-3 rounded-xl border bg-card p-4 shadow-xs'>
          <div className='space-y-0.5'>
            <div className='flex items-center gap-2'>
              <DatabaseIcon className='size-4 text-primary' />
              <h4 className='text-sm font-medium'>{t('bindDatabases')}</h4>
            </div>
            <p className='text-xs text-muted-foreground'>
              {t('bindDatabasesHint')}
            </p>
          </div>

          <div className='space-y-2.5'>
            {review.database_bindings.map(
              ({ name, description, resource_ref: ref, candidates }) => (
                <div
                  key={ref}
                  className='grid items-center gap-3 rounded-lg border bg-muted/20 p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]'
                >
                  <div className='min-w-0 space-y-1'>
                    <div className='flex flex-wrap items-center gap-1.5'>
                      <span
                        className='truncate text-sm font-medium'
                        title={name}
                      >
                        {name}
                      </span>
                      <code className='rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground'>
                        {ref}
                      </code>
                    </div>
                    {description && (
                      <p className='break-words text-xs text-muted-foreground'>
                        {description}
                      </p>
                    )}
                  </div>
                  <Select
                    disabled={!candidates.length}
                    value={value.database_bindings[ref]?.toString() ?? ''}
                    onValueChange={(id) =>
                      onChange({
                        ...value,
                        database_bindings: {
                          ...value.database_bindings,
                          [ref]: Number(id),
                        },
                      })
                    }
                  >
                    <SelectTrigger
                      className='w-full bg-background'
                      aria-label={t('targetDatabase', { name })}
                    >
                      <SelectValue
                        placeholder={t(
                          candidates.length ? 'chooseDatabase' : 'noDatabase',
                        )}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {candidates.map((db) => (
                        <SelectItem key={db.id} value={String(db.id)}>
                          {db.name} · #{db.id}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ),
            )}
          </div>
        </section>
      )}

      {conflicts.length > 0 && (
        <section className='space-y-3 rounded-xl border border-warning/30 bg-card p-4 shadow-xs'>
          <div className='space-y-0.5'>
            <div className='flex items-center gap-2'>
              <AlertTriangleIcon className='size-4 text-warning' />
              <h4 className='text-sm font-medium'>{t('conflicts')}</h4>
            </div>
            <p className='text-xs text-muted-foreground'>
              {t('conflictsHint')}
            </p>
          </div>

          <div className='space-y-2.5'>
            {conflicts.map(([ref, reasons]) => (
              <div
                key={ref}
                className='grid items-center gap-3 rounded-lg border bg-muted/20 p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]'
              >
                <div className='min-w-0 space-y-1'>
                  <code className='block break-all font-mono text-xs font-medium'>
                    {ref}
                  </code>
                  <p className='text-xs text-warning'>
                    {reasons.map((reason) => t(reason)).join(' · ')}
                  </p>
                </div>
                {!reasons.includes('duplicate_producer') && (
                  <ScopedInput
                    source={ref}
                    value={value.mark_renames[ref]}
                    required
                    onChange={(target) => update('mark_renames', ref, target)}
                  />
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {genomes.length > 0 && (
        <section className='space-y-2.5 rounded-xl border bg-card p-4 shadow-xs'>
          <div className='flex items-center gap-2'>
            <DnaIcon className='size-4 text-primary' />
            <h4 className='text-sm font-medium'>{t('genome')}</h4>
          </div>
          <div className='flex flex-wrap gap-2'>
            {genomes.map((genome) => (
              <div
                key={`${genome.ref}:${genome.required_index.join(',')}`}
                className='inline-flex flex-wrap items-center gap-1.5 rounded-lg border bg-muted/30 px-2.5 py-1.5 text-xs'
              >
                <code className='font-mono font-medium'>{genome.ref}</code>
                {genome.required_index.map((idx) => (
                  <Badge
                    key={idx}
                    variant='secondary'
                    className='px-1.5 py-0 font-mono text-[11px]'
                  >
                    {idx}
                  </Badge>
                ))}
              </div>
            ))}
          </div>
        </section>
      )}

      {inputs.length > 0 && (
        <Collapsible className='overflow-hidden rounded-xl border bg-card shadow-xs'>
          <CollapsibleTrigger className='flex w-full items-center gap-2.5 px-4 py-3 text-left transition-colors hover:bg-muted/30 aria-expanded:[&>svg:last-child]:rotate-180'>
            <SlidersHorizontalIcon className='size-4 shrink-0 text-muted-foreground' />
            <span className='flex-1 text-sm font-medium tabular-nums'>
              {t('optionalInputs', { count: inputs.length })}
            </span>
            <ChevronDownIcon className='size-4 shrink-0 text-muted-foreground transition-transform' />
          </CollapsibleTrigger>
          <CollapsibleContent className='space-y-3 border-t p-4'>
            <p className='text-xs text-muted-foreground'>{t('inputHint')}</p>
            <div className='space-y-2.5'>
              {inputs.map((ref) => (
                <div
                  key={ref}
                  className='grid items-center gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]'
                >
                  <code className='break-all rounded-md bg-muted/40 px-2.5 py-2 font-mono text-xs'>
                    {ref}
                  </code>
                  <ScopedInput
                    source={ref}
                    value={value.input_bindings[ref]}
                    onChange={(target) => update('input_bindings', ref, target)}
                  />
                </div>
              ))}
            </div>
          </CollapsibleContent>
        </Collapsible>
      )}
    </div>
  )
}
