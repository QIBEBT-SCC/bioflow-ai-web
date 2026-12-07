import type { Metadata } from 'next'
import { DownstreamEditorPageClient } from '@/components/downstream-editor/downstream-editor-page-client'
import { getProjectListHref } from '@/lib/project-navigation'

export const metadata: Metadata = {
  title: 'Downstream Analysis Workflow',
  description:
    'Interactive Python/Polars downstream statistical analysis and visualization editor.',
}

type DownstreamEditorPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function DownstreamEditorPage({
  searchParams,
}: DownstreamEditorPageProps) {
  const params = await searchParams
  const from = typeof params.from === 'string' ? params.from : null

  return (
    <DownstreamEditorPageClient projectListHref={getProjectListHref(from)} />
  )
}
