import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import {
  importStaticTools,
  importWorkflowPackage,
} from '@/app/actions/workflow-package'
import { invalidateAndBroadcast } from '@/lib/cache-sync'
import {
  libraryQueryKeys,
  projectQueryKeys,
  toolQueryKeys,
} from '@/lib/query-keys'
import type { ImportOptions } from '@/types/workflow-package'

export function useImportStaticTools() {
  const client = useQueryClient()
  const t = useTranslations('WorkflowPackage')
  return useMutation({
    mutationFn: importStaticTools,
    onSuccess: (result) => {
      void invalidateAndBroadcast(client, [
        toolQueryKeys.listAll,
        toolQueryKeys.groups(),
        toolQueryKeys.groupToolsAll,
        toolQueryKeys.searchAll,
        toolQueryKeys.imagesAll,
        toolQueryKeys.imageListAll,
        libraryQueryKeys.all,
      ])
      toast.success(
        t('registered', {
          created: result.created_tools.length,
          reused: result.reused_tools.length,
          images: result.created_images.length,
        }),
      )
    },
    onError: (error) =>
      toast.error(t('registrationFailed', { message: error.message })),
  })
}

export function useImportWorkflowPackage(projectId?: string) {
  const client = useQueryClient()
  const t = useTranslations('WorkflowPackage')
  return useMutation({
    mutationFn: ({ file, options }: { file: File; options: ImportOptions }) =>
      importWorkflowPackage(file, options, projectId),
    onSuccess: (result) => {
      void invalidateAndBroadcast(client, [
        projectQueryKeys.workflowsAll(String(result.project_id)),
        projectQueryKeys.lists,
        projectQueryKeys.recentAll,
      ])
      toast.success(t('imported', { count: result.workflow_uids.length }))
    },
    onError: (error) =>
      toast.error(t('importFailed', { message: error.message })),
  })
}
