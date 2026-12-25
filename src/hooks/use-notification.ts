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
import { invalidateAndBroadcast } from '@/lib/cache-sync'
import { notificationQueryKeys } from '@/lib/query-keys'
import type {
  NotificationChannelCreate,
  NotificationChannelUpdate,
} from '@/types/notification'

export function useNotificationChannels() {
  return useQuery({
    queryKey: notificationQueryKeys.channels(),
    queryFn: getNotificationChannels,
    refetchOnWindowFocus: true,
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
      void invalidateAndBroadcast(queryClient, [
        notificationQueryKeys.channels(),
      ])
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
      void invalidateAndBroadcast(queryClient, [
        notificationQueryKeys.channels(),
      ])
    },
  })
}

export function useDeleteNotificationChannel() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: deleteNotificationChannel,
    onSuccess: () => {
      void invalidateAndBroadcast(queryClient, [
        notificationQueryKeys.channels(),
      ])
    },
  })
}

export function useTestNotificationChannel() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: testNotificationChannel,
    onSuccess: () => {
      window.setTimeout(() => {
        void invalidateAndBroadcast(queryClient, [
          notificationQueryKeys.channels(),
        ])
      }, 1_500)
    },
  })
}
