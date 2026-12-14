'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  addSampleFile,
  calculateSampleFileMd5,
  createProjectFileMapping,
  createSample,
  deleteProjectFileMapping,
  deleteSample,
  deleteSampleFile,
  getProjectFileMapping,
  getProjectFileMappings,
  getSample,
  getSampleCount,
  getSampleFiles,
  getSamples,
  updateProjectFileMapping,
  updateSample,
} from '@/app/actions/sample'
import { invalidateAndBroadcast } from '@/lib/cache-sync'
import { sampleQueryKeys } from '@/lib/query-keys'
import type {
  AddSampleFileRequest,
  CreateProjectFileMappingRequest,
  CreateSampleRequest,
  PaginatedSamples,
  ProjectFileMapping,
  Sample,
  SampleFile,
  SampleListItem,
  UpdateProjectFileMappingRequest,
  UpdateSampleRequest,
} from '@/types/sample'

// ============================================
// Query Hooks (数据查询)
// ============================================

/**
 * 获取项目的样本列表
 */
export function useSamples(
  projectId: string,
  offset: number = 0,
  limit: number = 20,
) {
  return useQuery<SampleListItem[]>({
    queryKey: sampleQueryKeys.list(projectId, offset, limit),
    queryFn: async () => {
      const page = await getSamples(projectId, offset, limit)
      return page.data
    },
    enabled: !!projectId,
    staleTime: 30 * 1000,
  })
}

/**
 * 获取项目的样本分页列表
 */
export function useSamplesPage(
  projectId: string,
  offset: number = 0,
  limit: number = 20,
) {
  return useQuery<PaginatedSamples>({
    queryKey: sampleQueryKeys.page(projectId, offset, limit),
    queryFn: () => getSamples(projectId, offset, limit),
    enabled: !!projectId,
    staleTime: 30 * 1000,
  })
}

/**
 * 获取项目的样本数量
 */
export function useSampleCount(projectId: string) {
  return useQuery<number>({
    queryKey: sampleQueryKeys.count(projectId),
    queryFn: () => getSampleCount(projectId),
    enabled: !!projectId,
    staleTime: 30 * 1000,
  })
}

/**
 * 获取样本详情
 */
export function useSample(projectId: string, sampleUid: string) {
  return useQuery<Sample>({
    queryKey: sampleQueryKeys.detail(projectId, sampleUid),
    queryFn: () => getSample(projectId, sampleUid),
    enabled: !!projectId && !!sampleUid,
    staleTime: 30 * 1000,
  })
}

/**
 * 获取样本的文件列表
 */
export function useSampleFiles(projectId: string, sampleUid: string) {
  return useQuery<SampleFile[]>({
    queryKey: sampleQueryKeys.files(projectId, sampleUid),
    queryFn: () => getSampleFiles(projectId, sampleUid),
    enabled: !!projectId && !!sampleUid,
    staleTime: 30 * 1000,
  })
}

// ============================================
// Mutation Hooks (数据变更)
// ============================================

/**
 * 创建样本
 */
export function useCreateSample() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      projectId,
      data,
    }: {
      projectId: string
      data: CreateSampleRequest
    }) => createSample(projectId, data),
    onSuccess: (_, { projectId }) => {
      void invalidateAndBroadcast(queryClient, [
        sampleQueryKeys.project(projectId),
      ])
    },
  })
}

/**
 * 更新样本
 */
export function useUpdateSample() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      projectId,
      sampleUid,
      data,
    }: {
      projectId: string
      sampleUid: string
      data: UpdateSampleRequest
    }) => updateSample(projectId, sampleUid, data),
    onSuccess: (_, { projectId, sampleUid }) => {
      void invalidateAndBroadcast(queryClient, [
        sampleQueryKeys.project(projectId),
        sampleQueryKeys.detail(projectId, sampleUid),
      ])
    },
  })
}

/**
 * 删除样本
 */
export function useDeleteSample() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      projectId,
      sampleUid,
    }: {
      projectId: string
      sampleUid: string
    }) => deleteSample(projectId, sampleUid),
    onSuccess: (_, { projectId }) => {
      void invalidateAndBroadcast(queryClient, [
        sampleQueryKeys.project(projectId),
      ])
    },
  })
}

/**
 * 添加样本文件
 */
export function useAddSampleFile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      projectId,
      sampleUid,
      data,
    }: {
      projectId: string
      sampleUid: string
      data: AddSampleFileRequest
    }) => addSampleFile(projectId, sampleUid, data),
    onSuccess: (_, { projectId, sampleUid }) => {
      void invalidateAndBroadcast(queryClient, [
        sampleQueryKeys.detail(projectId, sampleUid),
        sampleQueryKeys.files(projectId, sampleUid),
      ])
    },
  })
}

/**
 * 删除样本文件
 */
export function useDeleteSampleFile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      projectId,
      sampleUid,
      fileUid,
    }: {
      projectId: string
      sampleUid: string
      fileUid: string
    }) => deleteSampleFile(projectId, sampleUid, fileUid),
    onSuccess: (_, { projectId, sampleUid }) => {
      void invalidateAndBroadcast(queryClient, [
        sampleQueryKeys.detail(projectId, sampleUid),
        sampleQueryKeys.files(projectId, sampleUid),
      ])
    },
  })
}

/**
 * 计算样本文件 MD5
 */
export function useCalculateSampleFileMd5() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      projectId,
      sampleUid,
      fileUid,
    }: {
      projectId: string
      sampleUid: string
      fileUid: string
    }) => calculateSampleFileMd5(projectId, sampleUid, fileUid),
    onSuccess: (_, { projectId, sampleUid }) => {
      void invalidateAndBroadcast(queryClient, [
        sampleQueryKeys.detail(projectId, sampleUid),
        sampleQueryKeys.files(projectId, sampleUid),
      ])
    },
  })
}

// ============================================
// Project File Mapping Hooks (项目文件映射)
// ============================================

/**
 * 获取项目的文件映射列表
 */
export function useProjectFileMappings(projectId: string) {
  return useQuery<ProjectFileMapping[]>({
    queryKey: sampleQueryKeys.fileMappingsAll(projectId),
    queryFn: () => getProjectFileMappings(projectId),
    enabled: !!projectId,
    staleTime: 30 * 1000,
  })
}

/**
 * 获取特定的文件映射
 */
export function useProjectFileMapping(projectId: string, keyword: string) {
  return useQuery<ProjectFileMapping>({
    queryKey: sampleQueryKeys.fileMapping(projectId, keyword),
    queryFn: () => getProjectFileMapping(projectId, keyword),
    enabled: !!projectId && !!keyword,
    staleTime: 30 * 1000,
  })
}

/**
 * 创建项目文件映射
 */
export function useCreateProjectFileMapping() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      projectId,
      data,
    }: {
      projectId: string
      data: CreateProjectFileMappingRequest
    }) => createProjectFileMapping(projectId, data),
    onSuccess: (_, { projectId }) => {
      void invalidateAndBroadcast(queryClient, [
        sampleQueryKeys.fileMappingsAll(projectId),
      ])
    },
  })
}

/**
 * 更新项目文件映射
 */
export function useUpdateProjectFileMapping() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      projectId,
      mappingId,
      data,
    }: {
      projectId: string
      mappingId: number
      data: UpdateProjectFileMappingRequest
    }) => updateProjectFileMapping(projectId, mappingId, data),
    onSuccess: (_, { projectId }) => {
      void invalidateAndBroadcast(queryClient, [
        sampleQueryKeys.fileMappingsAll(projectId),
      ])
    },
  })
}

/**
 * 删除项目文件映射
 */
export function useDeleteProjectFileMapping() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      projectId,
      mappingId,
    }: {
      projectId: string
      mappingId: number
    }) => deleteProjectFileMapping(projectId, mappingId),
    onSuccess: (_, { projectId }) => {
      void invalidateAndBroadcast(queryClient, [
        sampleQueryKeys.fileMappingsAll(projectId),
      ])
    },
  })
}
