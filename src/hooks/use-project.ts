'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createProject,
  createProjectTag,
  deleteProject,
  getProject,
  getProjects,
  getProjectTags,
  getRecentProjects,
  starProject,
  unstarProject,
  updateProject,
} from '@/app/actions/project'
import { invalidateAndBroadcast } from '@/lib/cache-sync'
import { projectQueryKeys } from '@/lib/query-keys'
import type {
  PaginatedProjects,
  ProjectCreateProp,
  ProjectPublic,
  ProjectSort,
  ProjectTagProp,
  ProjectUpdateProp,
  TagWithCount,
} from '@/types/project'
// ============================================
// Query Hooks (数据查询)
// ============================================
/**
 * 获取项目列表（分页）
 */
export function useProjects(
  offset: number = 0,
  limit: number = 20,
  filter?: string,
  sort: ProjectSort = 'recent',
  search?: string,
  tagId?: number | null,
) {
  return useQuery<PaginatedProjects>({
    queryKey: projectQueryKeys.list(offset, limit, filter, sort, search, tagId),
    queryFn: () => getProjects(offset, limit, filter, sort, search, tagId),
  })
}
/**
 * 获取最近访问/创建的项目
 */
export function useRecentProjects(limit: number = 5) {
  return useQuery<ProjectPublic[]>({
    queryKey: projectQueryKeys.recent(limit),
    queryFn: () => getRecentProjects(limit),
    refetchInterval: 60 * 1000,
  })
}
/**
 * 获取单个项目详情
 */
export function useProject(id: string) {
  return useQuery<ProjectPublic>({
    queryKey: projectQueryKeys.detail(id),
    queryFn: () => getProject(id),
    enabled: !!id,
  })
}

/**
 * 获取所有项目标签
 */
export function useProjectTags() {
  return useQuery<TagWithCount[]>({
    queryKey: projectQueryKeys.tags(),
    queryFn: getProjectTags,
    staleTime: 5 * 60 * 1000,
  })
}
// ============================================
// Mutation Hooks (数据变更)
// ============================================
/**
 * 创建项目
 */
export function useCreateProject() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ data }: { data: ProjectCreateProp }) => createProject(data),
    onSuccess: () => {
      void invalidateAndBroadcast(queryClient, [
        projectQueryKeys.lists,
        projectQueryKeys.recentAll,
      ])
    },
  })
}
/**
 * 更新项目
 */
export function useUpdateProject() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: ProjectUpdateProp }) =>
      updateProject(id, data),
    onSuccess: (data) => {
      void invalidateAndBroadcast(queryClient, [
        projectQueryKeys.lists,
        projectQueryKeys.recentAll,
        projectQueryKeys.detail(String(data.id)),
      ])
    },
  })
}
/**
 * 删除项目
 */
export function useDeleteProject() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteProject(id),
    onSuccess: (_, id) => {
      queryClient.removeQueries({ queryKey: projectQueryKeys.detail(id) })
      void invalidateAndBroadcast(queryClient, [
        projectQueryKeys.lists,
        projectQueryKeys.recentAll,
      ])
    },
  })
}
/**
 * 收藏项目
 */
export function useStarProject() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => starProject(id),
    onSuccess: (_, id) => {
      void invalidateAndBroadcast(queryClient, [
        projectQueryKeys.lists,
        projectQueryKeys.recentAll,
        projectQueryKeys.detail(id),
      ])
    },
  })
}
/**
 * 取消收藏项目
 */
export function useUnstarProject() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => unstarProject(id),
    onSuccess: (_, id) => {
      void invalidateAndBroadcast(queryClient, [
        projectQueryKeys.lists,
        projectQueryKeys.recentAll,
        projectQueryKeys.detail(id),
      ])
    },
  })
}
/**
 * 创建项目标签
 */
export function useCreateProjectTag() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ data }: { data: ProjectTagProp }) => createProjectTag(data),
    onSuccess: () => {
      void invalidateAndBroadcast(queryClient, [projectQueryKeys.tags()])
    },
  })
}
