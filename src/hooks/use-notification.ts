'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createNotificationChannel,
  deleteNotificationChannel,
  getNotificationChannels,
  getNotificationEvents,
  testNotificationChannel,
  updateNotificationChannel,
} from '@/app/actions/notification'
import { notificationQueryKeys } from '@/lib/query-keys'
import type {
  NotificationChannelCreate,
  NotificationChannelUpdate,
} from '@/types/notification'

export function useNotificationChannels() {
  return useQuery({
    queryKey: notificationQueryKeys.channels(),
    queryFn: getNotificationChannels,
    refetchInterval: 10_000,
  })
}

export function useNotificationEvents() {
  return useQuery({
    queryKey: notificationQueryKeys.events(),
    queryFn: getNotificationEvents,
    staleTime: Number.POSITIVE_INFINITY,
  })
}

export function useCreateNotificationChannel() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: NotificationChannelCreate) =>
      createNotificationChannel(data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: notificationQueryKeys.channels(),
      })
    },
  })
}

export function useUpdateNotificationChannel() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: number
      data: NotificationChannelUpdate
    }) => updateNotificationChannel(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: notificationQueryKeys.channels(),
      })
    },
  })
}

export function useDeleteNotificationChannel() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: deleteNotificationChannel,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: notificationQueryKeys.channels(),
      })
    },
  })
}

export function useTestNotificationChannel() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: testNotificationChannel,
    onSuccess: () => {
      window.setTimeout(() => {
        queryClient.invalidateQueries({
          queryKey: notificationQueryKeys.channels(),
        })
      }, 1_500)
    },
  })
}
