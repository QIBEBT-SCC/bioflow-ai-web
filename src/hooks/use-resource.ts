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
import { broadcastInvalidate, invalidateAndBroadcast } from '@/lib/cache-sync'
import { databaseQueryKeys, libraryQueryKeys } from '@/lib/query-keys'
import type { BioDbCreate, BioDbUpdate } from '@/types/resource'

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
    queryKey: databaseQueryKeys.list(offset, limit),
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
    queryKey: databaseQueryKeys.detail(id),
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
    queryKey: databaseQueryKeys.search(name, offset, limit),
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
      void invalidateAndBroadcast(queryClient, [
        databaseQueryKeys.listAll,
        databaseQueryKeys.searchAll,
        libraryQueryKeys.all,
      ])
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
      queryClient.setQueryData(databaseQueryKeys.detail(database.id), database)
      broadcastInvalidate(databaseQueryKeys.detail(database.id))
      void invalidateAndBroadcast(queryClient, [
        databaseQueryKeys.listAll,
        databaseQueryKeys.searchAll,
        libraryQueryKeys.all,
      ])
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
      // 删除详情缓存
      queryClient.removeQueries({ queryKey: databaseQueryKeys.detail(id) })
      void invalidateAndBroadcast(queryClient, [
        databaseQueryKeys.listAll,
        databaseQueryKeys.searchAll,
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
