import { clientFetch } from '@/lib/api-client'
import type { ToolHelpDoc } from '@/types/tool'

/**
 * 刷新文档
 */
export async function refreshDocument(uid: string): Promise<ToolHelpDoc> {
  return await clientFetch<ToolHelpDoc>(`/documents/${uid}/refresh`, {
    method: 'POST',
  })
}
