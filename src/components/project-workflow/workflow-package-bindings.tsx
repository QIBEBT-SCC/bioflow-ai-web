import { ChevronDownIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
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
    <div className='flex min-w-0 items-center rounded-md border bg-muted/40'>
      <code className='px-2 text-xs'>{prefix}</code>
      <Input
        aria-label={t(required ? 'rename' : 'remap', { ref: source })}
        required={required}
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
    <>
      {review.database_bindings.length > 0 && (
        <section className='space-y-2'>
          <h4 className='font-medium'>{t('bindDatabases')}</h4>
          {review.database_bindings.map(
            ({ name, description, resource_ref: ref, candidates }) => (
              <div key={ref} className='grid items-center gap-2 sm:grid-cols-2'>
                <div className='break-all'>
                  {name}{' '}
                  <code className='text-xs text-muted-foreground'>{ref}</code>
                  {description && (
                    <p className='text-xs text-muted-foreground'>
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
                    className='w-full'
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
                        {db.name} · {db.id}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ),
          )}
        </section>
      )}
      {conflicts.length > 0 && (
        <section className='space-y-2'>
          <h4 className='font-medium'>{t('conflicts')}</h4>
          {conflicts.map(([ref, reasons]) => (
            <div key={ref} className='grid items-center gap-2 sm:grid-cols-2'>
              <div className='break-all'>
                <code>{ref}</code>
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
        </section>
      )}
      {genomes.map((genome) => (
        <p key={genome.ref} className='break-all text-muted-foreground'>
          {t('genome')}{' '}
          <code>{[genome.ref, ...genome.required_index].join(' · ')}</code>
        </p>
      ))}
      {inputs.length > 0 && (
        <Collapsible>
          <CollapsibleTrigger className='flex items-center gap-2 font-medium aria-expanded:[&>svg]:rotate-180'>
            <ChevronDownIcon className='size-4' />
            {t('optionalInputs', { count: inputs.length })}
          </CollapsibleTrigger>
          <CollapsibleContent className='mt-2 space-y-2'>
            <p className='text-xs text-muted-foreground'>{t('inputHint')}</p>
            {inputs.map((ref) => (
              <div key={ref} className='grid items-center gap-2 sm:grid-cols-2'>
                <code className='break-all'>{ref}</code>
                <ScopedInput
                  source={ref}
                  value={value.input_bindings[ref]}
                  onChange={(target) => update('input_bindings', ref, target)}
                />
              </div>
            ))}
          </CollapsibleContent>
        </Collapsible>
      )}
    </>
  )
}
