'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { refreshDocument } from '@/app/actions/document'
import {
  createImage,
  getImage,
  getImageList,
  runInImage,
  searchImages,
  updateImage,
} from '@/app/actions/image'
import {
  createTool,
  deleteTool,
  getGroupTools,
  getTool,
  getToolArg,
  getToolGroupList,
  getToolList,
  getToolTagList,
  getToolUsage,
  markToolAIChecked,
  searchTools,
  updateTool,
} from '@/app/actions/tool'
import { broadcastInvalidate, invalidateAndBroadcast } from '@/lib/cache-sync'
import { libraryQueryKeys, toolQueryKeys } from '@/lib/query-keys'
import type { ToolArgPublic } from '@/types/node'
import type {
  DockerToolCreate,
  DockerToolUpdate,
  PaginatedToolImages,
  PaginatedTools,
  SimpleToolInfo,
  ToolGroup,
  ToolImage,
  ToolImagePublic,
  ToolInfo,
  ToolTag,
  ToolUsage,
} from '@/types/tool'

/**
 * 获取工具参数（用于节点编辑器）
 */
export const useToolArg = (uid: string) => {
  return useQuery<ToolArgPublic>({
    queryKey: toolQueryKeys.arg(uid),
    queryFn: () => getToolArg(uid),
    enabled: !!uid,
    staleTime: 10 * 60 * 1000,
  })
}

/**
 * 获取工具分组列表
 */
export const useToolGroupList = () => {
  return useQuery<ToolGroup[]>({
    queryKey: toolQueryKeys.groups(),
    queryFn: () => getToolGroupList(),
    staleTime: 10 * 60 * 1000,
  })
}

/**
 * 获取分组下的工具列表
 */
export const useGroupTools = (parent_id?: number) => {
  return useQuery<SimpleToolInfo[]>({
    queryKey: toolQueryKeys.groupTools(parent_id),
    queryFn: () => getGroupTools(parent_id),
    staleTime: 10 * 60 * 1000,
  })
}

/**
 * 搜索工具
 */
export const useSearchTools = (
  name: string,
  offset: number = 0,
  limit: number = 12,
) => {
  return useQuery<PaginatedTools>({
    queryKey: toolQueryKeys.search(name, offset, limit),
    queryFn: () => searchTools(name, offset, limit),
    enabled: !!name,
    staleTime: 2 * 60 * 1000,
  })
}

/**
 * 获取工具标签列表
 */
export const useToolTagList = () => {
  return useQuery<ToolTag[]>({
    queryKey: toolQueryKeys.tags(),
    queryFn: () => getToolTagList(),
    staleTime: 10 * 60 * 1000,
  })
}

/**
 * 获取工具列表
 */
export const useToolList = (offset: number = 0, limit: number = 10) => {
  return useQuery<PaginatedTools>({
    queryKey: toolQueryKeys.list(offset, limit),
    queryFn: () => getToolList(offset, limit),
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * 获取工具详情
 */
export const useTool = (uid: string) => {
  return useQuery<ToolInfo>({
    queryKey: toolQueryKeys.detail(uid),
    queryFn: () => getTool(uid),
    enabled: !!uid,
    staleTime: 5 * 60 * 1000,
  })
}

export const useToolUsage = (
  uid: string,
  workflowOffset: number = 0,
  runOffset: number = 0,
  limit: number = 10,
  enabled: boolean = true,
) => {
  return useQuery<ToolUsage>({
    queryKey: toolQueryKeys.usage(uid, workflowOffset, runOffset, limit),
    queryFn: () => getToolUsage(uid, workflowOffset, runOffset, limit),
    enabled: enabled && !!uid,
  })
}

/**
 * 创建工具
 */
export const useCreateTool = () => {
  const queryClient = useQueryClient()
  const t = useTranslations('Toast.tool')

  return useMutation({
    mutationFn: (tool: DockerToolCreate) => createTool(tool),
    onSuccess: () => {
      void invalidateAndBroadcast(queryClient, [
        toolQueryKeys.listAll,
        toolQueryKeys.groupToolsAll,
        toolQueryKeys.searchAll,
        libraryQueryKeys.all,
      ])
      toast.success(t('createSuccess'))
    },
    onError: (error: Error) => {
      toast.error(t('createFailed', { message: error.message }))
    },
  })
}

/**
 * 删除工具
 */
export const useDeleteTool = () => {
  const queryClient = useQueryClient()
  const t = useTranslations('Toast.tool')

  return useMutation({
    mutationFn: (uid: string) => deleteTool(uid),
    onSuccess: () => {
      void invalidateAndBroadcast(queryClient, [
        toolQueryKeys.listAll,
        toolQueryKeys.groupToolsAll,
        toolQueryKeys.searchAll,
        toolQueryKeys.usageAll,
        libraryQueryKeys.all,
      ])
      toast.success(t('deleteSuccess'))
    },
    onError: (error: Error) => {
      toast.error(t('deleteFailed', { message: error.message }))
    },
  })
}

/**
 * 更新工具
 */
export const useUpdateTool = () => {
  const queryClient = useQueryClient()
  const t = useTranslations('Toast.tool')

  return useMutation({
    mutationFn: ({
      uid,
      tool,
    }: {
      uid: string
      tool: Partial<DockerToolUpdate>
    }) => updateTool(uid, tool),
    onSuccess: (_data, variables) => {
      void invalidateAndBroadcast(queryClient, [
        toolQueryKeys.detail(variables.uid),
        toolQueryKeys.arg(variables.uid),
        toolQueryKeys.listAll,
        toolQueryKeys.groupToolsAll,
        libraryQueryKeys.all,
      ])
      toast.success(t('updateSuccess'))
    },
    onError: (error: Error) => {
      toast.error(t('updateFailed', { message: error.message }))
    },
  })
}

/**
 * 将 AI Unchecked 工具标记为 AI Checked
 */
export const useMarkToolAIChecked = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (uid: string) => markToolAIChecked(uid),
    onSuccess: (data, uid) => {
      queryClient.setQueryData<ToolInfo>(toolQueryKeys.detail(uid), (tool) =>
        tool ? { ...tool, tags: data.tags } : tool,
      )
      queryClient.setQueryData<ToolArgPublic>(toolQueryKeys.arg(uid), (tool) =>
        tool ? { ...tool, tags: data.tags } : tool,
      )
      broadcastInvalidate(toolQueryKeys.detail(uid), toolQueryKeys.arg(uid))
      void invalidateAndBroadcast(queryClient, [
        toolQueryKeys.listAll,
        toolQueryKeys.groupToolsAll,
        toolQueryKeys.searchAll,
        libraryQueryKeys.all,
      ])
    },
  })
}

/**
 * 搜索镜像
 */
export const useSearchImages = (
  name: string,
  offset: number = 0,
  limit: number = 12,
) => {
  return useQuery<PaginatedToolImages>({
    queryKey: toolQueryKeys.images(name, offset, limit),
    queryFn: () => searchImages(name, offset, limit),
    enabled: !!name,
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * 获取镜像列表
 */
export const useImageList = (offset: number = 0, limit: number = 12) => {
  return useQuery<PaginatedToolImages>({
    queryKey: toolQueryKeys.imageList(offset, limit),
    queryFn: () => getImageList(offset, limit),
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * 获取镜像详情
 */
export const useImage = (uid: string) => {
  return useQuery<ToolImagePublic>({
    queryKey: toolQueryKeys.imageDetail(uid),
    queryFn: () => getImage(uid),
    enabled: !!uid,
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * 创建镜像
 */
export const useCreateImage = () => {
  const queryClient = useQueryClient()
  const t = useTranslations('Toast.image')

  return useMutation({
    mutationFn: (image: ToolImage) => createImage(image),
    onSuccess: () => {
      void invalidateAndBroadcast(queryClient, [
        toolQueryKeys.imagesAll,
        toolQueryKeys.imageListAll,
        libraryQueryKeys.all,
      ])
      toast.success(t('createSuccess'))
    },
    onError: (error: Error) => {
      toast.error(t('createFailed', { message: error.message }))
    },
  })
}

/**
 * 更新镜像
 */
export const useUpdateImage = () => {
  const queryClient = useQueryClient()
  const t = useTranslations('Toast.image')

  return useMutation({
    mutationFn: ({ uid, image }: { uid: string; image: Partial<ToolImage> }) =>
      updateImage(uid, image),
    onSuccess: (_data, variables) => {
      void invalidateAndBroadcast(queryClient, [
        toolQueryKeys.imagesAll,
        toolQueryKeys.imageDetail(variables.uid),
        toolQueryKeys.imageListAll,
        libraryQueryKeys.all,
      ])
      toast.success(t('updateSuccess'))
    },
    onError: (error: Error) => {
      toast.error(t('updateFailed', { message: error.message }))
    },
  })
}

/**
 * 在镜像中运行命令
 */
export const useRunInImage = () => {
  return useMutation({
    mutationFn: ({ uid, command }: { uid: string; command: string }) =>
      runInImage(uid, command),
  })
}

/**
 * 刷新文档
 */
export const useRefreshDocument = () => {
  const queryClient = useQueryClient()
  const t = useTranslations('Toast.document')

  return useMutation({
    mutationFn: (uid: string) => refreshDocument(uid),
    onSuccess: (_data, uid) => {
      void invalidateAndBroadcast(queryClient, [toolQueryKeys.detail(uid)])
      toast.success(t('refreshSuccess'))
    },
    onError: (error: Error) => {
      toast.error(t('refreshFailed', { message: error.message }))
    },
  })
}
