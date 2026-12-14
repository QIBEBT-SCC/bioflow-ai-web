'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import {
  buildGenomeIndex,
  deleteGenome,
  downloadGenome,
  getGenome,
  getGenomeCount,
  getGenomeList,
  searchGenome,
} from '@/app/actions/genome'
import { invalidateAndBroadcast } from '@/lib/cache-sync'
import { genomeQueryKeys, libraryQueryKeys } from '@/lib/query-keys'
import type {
  ReferenceGenomeBuildIndexRequest,
  ReferenceGenomeDownloadRequest,
} from '@/types/genome'

// ============================================
// Query Hooks
// ============================================

/**
 * 基因组列表（分页）
 */
export const useGenomeList = (offset: number = 0, enabled: boolean = true) => {
  return useQuery({
    queryKey: genomeQueryKeys.list(offset),
    queryFn: () => getGenomeList(offset, 10),
    enabled,
    staleTime: 30 * 1000, // 30s，因为 building 状态会变化
  })
}

/**
 * 基因组总数
 */
export const useGenomeCount = () => {
  return useQuery({
    queryKey: genomeQueryKeys.count(),
    queryFn: () => getGenomeCount(),
    staleTime: 30 * 1000,
  })
}

/**
 * 搜索本地基因组
 */
export const useSearchGenome = (q: string) => {
  return useQuery({
    queryKey: genomeQueryKeys.search(q),
    queryFn: () => searchGenome(q),
    enabled: q.trim().length > 0,
    staleTime: 15 * 1000,
  })
}

/**
 * 单个基因组详情
 */
export const useGenome = (id: number | null) => {
  return useQuery({
    queryKey: genomeQueryKeys.detail(id),
    queryFn: () => getGenome(id ?? -1),
    enabled: id !== null,
    staleTime: 15 * 1000,
  })
}

// ============================================
// Mutation Hooks
// ============================================

/**
 * 删除基因组
 */
export const useDeleteGenome = () => {
  const t = useTranslations('Toast.genome')
  const tUnknown = useTranslations('Toast')
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: number) => deleteGenome(id),
    onSuccess: (_, id) => {
      toast.success(t('deleteSuccess'))
      queryClient.removeQueries({ queryKey: genomeQueryKeys.detail(id) })
      void invalidateAndBroadcast(queryClient, [
        genomeQueryKeys.listAll,
        genomeQueryKeys.count(),
        libraryQueryKeys.all,
      ])
    },
    onError: (error: Error) => {
      toast.error(
        t('deleteFailed', {
          message: error.message || tUnknown('unknownError'),
        }),
      )
    },
  })
}

/**
 * 下载新基因组（触发后台任务）
 */
export const useDownloadGenome = () => {
  const t = useTranslations('Toast.genome')
  const tUnknown = useTranslations('Toast')
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: ReferenceGenomeDownloadRequest) => downloadGenome(data),
    onSuccess: (resp) => {
      if (resp.task_id) {
        toast.success(
          t('downloadSubmitted', {
            species: resp.species_name,
            accession: resp.ncbi_accession,
          }),
        )
      } else {
        toast.info(t('alreadyExists', { species: resp.species_name }))
      }
      void invalidateAndBroadcast(queryClient, [
        genomeQueryKeys.listAll,
        genomeQueryKeys.count(),
        libraryQueryKeys.all,
      ])
    },
    onError: (error: Error & { status?: number }) => {
      if (error.status === 404) {
        toast.error(t('notFound'))
      } else {
        toast.error(
          t('downloadFailed', {
            message: error.message || tUnknown('unknownError'),
          }),
        )
      }
    },
  })
}

/**
 * 为已有基因组构建索引
 */
export const useBuildGenomeIndex = () => {
  const t = useTranslations('Toast.genome')
  const tUnknown = useTranslations('Toast')
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: number
      data: ReferenceGenomeBuildIndexRequest
    }) => buildGenomeIndex(id, data),
    onSuccess: (resp, { id }) => {
      toast.success(t('buildSubmitted', { message: resp.message }))
      // 刷新详情缓存（状态会变 building）
      void invalidateAndBroadcast(queryClient, [
        genomeQueryKeys.detail(id),
        genomeQueryKeys.listAll,
      ])
    },
    onError: (error: Error) => {
      toast.error(
        t('buildFailed', {
          message: error.message || tUnknown('unknownError'),
        }),
      )
    },
  })
}
