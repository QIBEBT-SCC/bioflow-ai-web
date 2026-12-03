import type {
  DownstreamHandleKind,
  DownstreamNodeType,
} from '@/types/downstream'

export interface DownstreamNodeColorScheme {
  primary: string
  border: string
  bg: string
  focusRing: string
}

export const downstreamNodeColors: Record<
  DownstreamNodeType,
  DownstreamNodeColorScheme
> = {
  ds_sample_collection: {
    primary: 'text-teal-900',
    border: 'border-teal-500',
    bg: 'bg-teal-50/60',
    focusRing:
      'focus-visible:ring focus-visible:ring-teal-400 focus-visible:ring-offset-2',
  },
  ds_project_file: {
    primary: 'text-sky-900',
    border: 'border-sky-500',
    bg: 'bg-sky-50/60',
    focusRing:
      'focus-visible:ring focus-visible:ring-sky-400 focus-visible:ring-offset-2',
  },
  ds_transform: {
    primary: 'text-indigo-900',
    border: 'border-indigo-500',
    bg: 'bg-indigo-50/60',
    focusRing:
      'focus-visible:ring focus-visible:ring-indigo-400 focus-visible:ring-offset-2',
  },
  ds_plot: {
    primary: 'text-fuchsia-900',
    border: 'border-fuchsia-500',
    bg: 'bg-fuchsia-50/60',
    focusRing:
      'focus-visible:ring focus-visible:ring-fuchsia-400 focus-visible:ring-offset-2',
  },
  ds_export: {
    primary: 'text-amber-900',
    border: 'border-amber-500',
    bg: 'bg-amber-50/60',
    focusRing:
      'focus-visible:ring focus-visible:ring-amber-400 focus-visible:ring-offset-2',
  },
  ds_code: {
    primary: 'text-slate-900',
    border: 'border-slate-600',
    bg: 'bg-slate-100/70',
    focusRing:
      'focus-visible:ring focus-visible:ring-slate-400 focus-visible:ring-offset-2',
  },
}

export function downstreamConnectedHandleClass(
  kind: DownstreamHandleKind,
): string {
  switch (kind) {
    case 'table':
      return 'border-indigo-500! bg-indigo-100!'
    case 'path':
      return 'border-amber-500! bg-amber-100!'
    default:
      return 'border-slate-500! bg-slate-100!'
  }
}
