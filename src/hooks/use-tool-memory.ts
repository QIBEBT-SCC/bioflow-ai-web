'use client'

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import {
  createToolMemory,
  deleteToolMemory,
  getToolMemories,
  getToolMemory,
  getToolMemorySummaries,
  updateToolMemory,
} from '@/app/actions/tool-memory'
import { invalidateAndBroadcast } from '@/lib/cache-sync'
import { libraryQueryKeys, toolMemoryQueryKeys } from '@/lib/query-keys'
import type { ToolMemoryCreate, ToolMemoryUpdate } from '@/types/tool-memory'

export function useToolMemories(
  toolUid: string | undefined,
  offset: number,
  limit: number,
) {
  return useQuery({
    queryKey: toolMemoryQueryKeys.list(toolUid, offset, limit),
    queryFn: () => getToolMemories(toolUid, offset, limit),
    placeholderData: keepPreviousData,
  })
}

export function useToolMemorySummaries(toolUid: string) {
  return useQuery({
    queryKey: toolMemoryQueryKeys.byTool(toolUid),
    queryFn: () => getToolMemorySummaries(toolUid),
    enabled: !!toolUid,
  })
}

export function useToolMemory(uid: string | null) {
  return useQuery({
    queryKey: toolMemoryQueryKeys.detail(uid),
    queryFn: () => getToolMemory(uid as string),
    enabled: !!uid,
  })
}

export function useCreateToolMemory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: ToolMemoryCreate) => createToolMemory(data),
    onSuccess: () => {
      void invalidateAndBroadcast(queryClient, [
        toolMemoryQueryKeys.all,
        libraryQueryKeys.all,
      ])
    },
  })
}

export function useUpdateToolMemory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ uid, data }: { uid: string; data: ToolMemoryUpdate }) =>
      updateToolMemory(uid, data),
    onSuccess: () => {
      void invalidateAndBroadcast(queryClient, [
        toolMemoryQueryKeys.all,
        libraryQueryKeys.all,
      ])
    },
  })
}

export function useDeleteToolMemory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (uid: string) => deleteToolMemory(uid),
    onSuccess: () => {
      void invalidateAndBroadcast(queryClient, [
        toolMemoryQueryKeys.all,
        libraryQueryKeys.all,
      ])
    },
  })
}
