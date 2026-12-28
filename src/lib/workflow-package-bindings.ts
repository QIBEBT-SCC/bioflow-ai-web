import type { ImportOptions, ImportReview } from '@/types/workflow-package'

export type Bindings = Pick<
  ImportOptions,
  'database_bindings' | 'mark_renames' | 'input_bindings'
>

export const emptyBindings: Bindings = {
  database_bindings: {},
  mark_renames: {},
  input_bindings: {},
}

// Inspect reports form requirements and missing tools as English blocker strings.
// Derive those from their structured fields and keep unknown blockers blocking.
export function remainingBlockers(review: ImportReview, bindings: Bindings) {
  const { database_bindings, mark_renames } = bindings
  const unbound = review.database_bindings.some(
    (db) =>
      !db.candidates.some((c) => c.id === database_bindings[db.resource_ref]),
  )
  const conflicts = Object.entries(review.mark_conflicts)
  const unresolved =
    conflicts.some(
      ([ref, reasons]) =>
        reasons.includes('duplicate_producer') ||
        !mark_renames[ref] ||
        mark_renames[ref] in review.mark_conflicts,
    ) ||
    new Set(Object.values(mark_renames)).size !==
      Object.keys(mark_renames).length
  const invalid = [
    ...Object.values(mark_renames),
    ...Object.values(bindings.input_bindings),
  ].some((target) => {
    const name = target.slice(target.indexOf(':') + 1)
    return !name.trim() || /[/:\\]/.test(name)
  })
  const handled = new Set<string>()
  if (review.database_bindings.length)
    handled.add('Bind every database to an existing target database.')
  if (conflicts.length) handled.add('Resolve conflicting Mark producers.')
  if (review.missing_prebuilt_tools.length)
    handled.add('Install the missing official Prebuilt tools.')
  if (review.third_party_tools.length)
    handled.add(
      'Ask an administrator to review and register the missing custom tools.',
    )
  const other = review.blockers.filter((message) => !handled.has(message))
  return {
    other,
    invalid,
    unresolved,
    blocked:
      invalid ||
      unbound ||
      unresolved ||
      other.length > 0 ||
      review.missing_prebuilt_tools.length > 0 ||
      review.third_party_tools.length > 0,
  }
}
