'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import {
  createDB,
  deleteDB,
  getDB,
  getDBList,
  searchDB,
  updateDB,
} from '@/app/actions/resource'
import type {
  BioDbCreate,
  BioDbUpdate,
  PaginatedBioDbSimple,
  PaginatedBioDbs,
} from '@/types/resource'

// ============================================
// Query Hooks (数据查询)
// ============================================

/**
 * 获取数据库列表（分页）
 */
export const useDBList = (
  offset: number = 0,
  limit: number = 8,
  enabled: boolean = true,
) => {
  return useQuery({
    queryKey: ['databases', 'list', offset, limit],
    queryFn: () => getDBList(offset, limit),
    enabled,
    staleTime: 5 * 60 * 1000, // 5分钟缓存
  })
}

/**
 * 获取单个数据库详情
 */
export const useDB = (id: number) => {
  return useQuery({
    queryKey: ['database', id],
    queryFn: () => getDB(id),
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * 搜索数据库
 */
export const useSearchDB = (
  name: string,
  offset: number = 0,
  limit: number = 10,
) => {
  return useQuery({
    queryKey: ['databases', 'search', name, offset, limit],
    queryFn: () => searchDB(name, offset, limit),
    enabled: !!name && name.trim().length > 0, // 只有有搜索词时才查询
    staleTime: 2 * 60 * 1000, // 搜索结果缓存2分钟
  })
}

// ============================================
// Mutation Hooks (数据变更)
// ============================================

/**
 * 创建数据库
 */
export const useCreateDB = () => {
  const t = useTranslations('Toast.database')
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: BioDbCreate) => createDB(data),
    onSuccess: () => {
      toast.success(t('createSuccess'))
      queryClient.invalidateQueries({ queryKey: ['databases', 'list'] })
      queryClient.invalidateQueries({ queryKey: ['databases', 'search'] })
    },
    onError: (error: Error & { status?: number }) => {
      // 错误由组件处理，这里只记录
      console.error('Create database error:', error)
    },
  })
}

/**
 * 更新数据库
 */
export const useUpdateDB = () => {
  const t = useTranslations('Toast.database')
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: BioDbUpdate }) =>
      updateDB(id, data),
    onSuccess: (database) => {
      toast.success(t('updateSuccess'))
      queryClient.setQueryData(['database', database.id], database)
      queryClient.invalidateQueries({ queryKey: ['databases', 'list'] })
      queryClient.invalidateQueries({ queryKey: ['databases', 'search'] })
    },
    onError: (error: Error & { status?: number }) => {
      // 错误由组件处理，这里只记录
      console.error('Update database error:', error)
    },
  })
}

/**
 * 删除数据库
 */
export const useDeleteDB = () => {
  const t = useTranslations('Toast.database')
  const tUnknown = useTranslations('Toast')
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: number) => deleteDB(id),
    onSuccess: (_, id) => {
      toast.success(t('deleteSuccess'))
      queryClient.invalidateQueries({ queryKey: ['databases', 'list'] })
      queryClient.invalidateQueries({ queryKey: ['databases', 'search'] })
      // 删除详情缓存
      queryClient.removeQueries({ queryKey: ['database', id] })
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

// ============================================
// 辅助 Hooks
// ============================================

/**
 * 预加载数据库详情（用于悬停时预加载）
 */
export const usePrefetchDB = () => {
  const queryClient = useQueryClient()

  return (id: number) => {
    queryClient.prefetchQuery({
      queryKey: ['database', id],
      queryFn: () => getDB(id),
      staleTime: 5 * 60 * 1000,
    })
  }
}

/**
 * 乐观更新：删除数据库（立即从列表移除，后台确认）
 */
export const useOptimisticDeleteDB = () => {
  const t = useTranslations('Toast.database')
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: number) => deleteDB(id),
    onMutate: async (id) => {
      // 取消所有相关查询
      await queryClient.cancelQueries({ queryKey: ['databases', 'list'] })

      // 保存之前的数据（用于回滚）
      const previousData = queryClient.getQueriesData({
        queryKey: ['databases', 'list'],
      })

      // 乐观更新：从所有列表中移除该数据库
      queryClient.setQueriesData<PaginatedBioDbSimple>(
        { queryKey: ['databases', 'list'] },
        (old) =>
          old
            ? {
                ...old,
                total: Math.max(0, old.total - 1),
                data: old.data.filter((db) => db.id !== id),
              }
            : old,
      )
      queryClient.setQueriesData<PaginatedBioDbs>(
        { queryKey: ['databases', 'search'] },
        (old) =>
          old
            ? {
                ...old,
                total: Math.max(0, old.total - 1),
                data: old.data.filter((db) => db.id !== id),
              }
            : old,
      )

      return { previousData }
    },
    onError: (_err, _id, context) => {
      // 回滚
      if (context?.previousData) {
        for (const [queryKey, data] of context.previousData) {
          queryClient.setQueryData(queryKey, data)
        }
      }
      toast.error(t('deleteFailedGeneric'))
    },
    onSuccess: (_, id) => {
      toast.success(t('deleteSuccess'))
      queryClient.removeQueries({ queryKey: ['database', id] })
      queryClient.invalidateQueries({ queryKey: ['databases', 'list'] })
      queryClient.invalidateQueries({ queryKey: ['databases', 'search'] })
    },
  })
}
