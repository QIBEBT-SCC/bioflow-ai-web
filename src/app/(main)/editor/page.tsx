import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EditorPageClient } from '@/app/(main)/editor/editor-page-client'

export const metadata: Metadata = {
  title: 'Workflow Editor',
  description:
    'Browse public templates and edit project workflows or subgraphs.',
}

export default function EditorPage() {
  return (
    <Suspense>
      <EditorPageClient />
    </Suspense>
  )
}
