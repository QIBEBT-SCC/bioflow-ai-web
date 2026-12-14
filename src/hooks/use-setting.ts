'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createLLMModel,
  createLLMProvider,
  deleteLLMModel,
  deleteLLMProvider,
  downloadLLMStatisticsDetails,
  getLLMModel,
  getLLMModels,
  getLLMProvider,
  getLLMProviders,
  getLLMSettings,
  getLLMStatisticsDetails,
  getLLMStatisticsOverview,
  getProviderModels,
  testLLMModel,
  updateLLMModel,
  updateLLMProvider,
  updateLLMSetting,
} from '@/app/actions/setting'
import { settingQueryKeys } from '@/lib/query-keys'
import type {
  LLMModelCreate,
  LLMModelUpdate,
  LLMProviderCreate,
  LLMProviderUpdate,
  LLMSettingUpdate,
} from '@/types/setting'

// ============================================
// Query Hooks
// ============================================

export function useLLMProviders() {
  return useQuery({
    queryKey: settingQueryKeys.providers(),
    queryFn: getLLMProviders,
    staleTime: 60 * 1000,
  })
}

export function useLLMModels() {
  return useQuery({
    queryKey: settingQueryKeys.models(),
    queryFn: getLLMModels,
    staleTime: 60 * 1000,
  })
}

export function useProviderModels(providerId: number) {
  return useQuery({
    queryKey: settingQueryKeys.providerModels(providerId),
    queryFn: () => getProviderModels(providerId),
    enabled: !!providerId,
  })
}

export function useLLMProvider(id: number) {
  return useQuery({
    queryKey: settingQueryKeys.provider(id),
    queryFn: () => getLLMProvider(id),
    enabled: !!id,
  })
}

export function useLLMModel(id: number) {
  return useQuery({
    queryKey: settingQueryKeys.model(id),
    queryFn: () => getLLMModel(id),
    enabled: !!id,
  })
}

// ============================================
// Global Settings Hooks
// ============================================

export function useLLMSettings() {
  return useQuery({
    queryKey: settingQueryKeys.settings(),
    queryFn: getLLMSettings,
    staleTime: 60 * 1000,
  })
}

// ============================================
// Statistics Hooks
// ============================================

export function useLLMStatisticsOverview(params?: {
  start_date?: string
  end_date?: string
}) {
  return useQuery({
    queryKey: settingQueryKeys.statsOverview(params),
    queryFn: () => getLLMStatisticsOverview(params),
  })
}

export function useLLMStatisticsDetails(params: {
  start_date?: string
  end_date?: string
  limit?: number
  offset?: number
}) {
  return useQuery({
    queryKey: settingQueryKeys.statsDetails(params),
    queryFn: () => getLLMStatisticsDetails(params),
  })
}

export function useDownloadLLMStatisticsDetails() {
  return useMutation({
    mutationFn: (params?: { start_date?: string; end_date?: string }) =>
      downloadLLMStatisticsDetails(params),
  })
}

// ============================================
// Mutation Hooks
// ============================================

// --- Providers ---

export function useCreateLLMProvider() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: LLMProviderCreate) => createLLMProvider(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingQueryKeys.providers() })
    },
  })
}

export function useUpdateLLMProvider() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: LLMProviderUpdate }) =>
      updateLLMProvider(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingQueryKeys.providers() })
      queryClient.invalidateQueries({ queryKey: settingQueryKeys.models() })
      queryClient.invalidateQueries({ queryKey: settingQueryKeys.settings() })
    },
  })
}

export function useDeleteLLMProvider() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => deleteLLMProvider(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingQueryKeys.providers() })
      queryClient.invalidateQueries({ queryKey: settingQueryKeys.models() })
      queryClient.invalidateQueries({ queryKey: settingQueryKeys.settings() })
    },
  })
}

// --- Models ---

export function useCreateLLMModel() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: LLMModelCreate) => createLLMModel(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingQueryKeys.models() })
      queryClient.invalidateQueries({
        queryKey: settingQueryKeys.providerModelsAll,
      })
      queryClient.invalidateQueries({ queryKey: settingQueryKeys.providers() })
    },
  })
}

export function useUpdateLLMModel() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: LLMModelUpdate }) =>
      updateLLMModel(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingQueryKeys.models() })
      queryClient.invalidateQueries({
        queryKey: settingQueryKeys.providerModelsAll,
      })
      queryClient.invalidateQueries({ queryKey: settingQueryKeys.providers() })
    },
  })
}

export function useDeleteLLMModel() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => deleteLLMModel(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingQueryKeys.models() })
      queryClient.invalidateQueries({
        queryKey: settingQueryKeys.providerModelsAll,
      })
      queryClient.invalidateQueries({ queryKey: settingQueryKeys.providers() })
    },
  })
}

export function useTestLLMModel() {
  return useMutation({
    mutationFn: (id: number) => testLLMModel(id),
  })
}

// ============================================
// Global Settings Mutations
// ============================================

export function useUpdateLLMSetting() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: LLMSettingUpdate) => updateLLMSetting(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingQueryKeys.settings() })
    },
  })
}
