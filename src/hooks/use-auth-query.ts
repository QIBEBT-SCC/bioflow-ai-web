'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { clientFetch } from '@/lib/api-client'
import { broadcastAuthChanged } from '@/lib/cache-sync'
import { authQueryKeys, userQueryKeys } from '@/lib/query-keys'
import { useChatSidebarStore } from '@/stores/chat-sidebar-store'
import type { User } from '@/types/auth'

export function useAuth() {
  const { data: user, isLoading: loading } = useQuery({
    queryKey: authQueryKeys.me(),
    queryFn: async () => {
      try {
        const currentUser = await clientFetch<User>('/auth/me')
        useChatSidebarStore.getState().syncOwner(currentUser.email)
        return currentUser
      } catch {
        return null
      }
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  })

  return { user: user ?? null, loading }
}

export function useLogout() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async () => {
      await clientFetch('/auth/logout', { method: 'POST' })
    },
    onSuccess: () => {
      queryClient.clear()
      useChatSidebarStore.getState().resetSessions()
      broadcastAuthChanged('logout')
      window.location.href = '/'
    },
    onError: () => {
      queryClient.clear()
      useChatSidebarStore.getState().resetSessions()
      broadcastAuthChanged('logout')
      window.location.href = '/'
    },
  })
}

export function useRefreshUser() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => clientFetch<User>('/auth/me'),
    onSuccess: (data) => {
      useChatSidebarStore.getState().syncOwner(data.email)
      queryClient.setQueryData(authQueryKeys.me(), data)
    },
  })
}

export function useUpdateProfile() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ username }: { username: string }) =>
      clientFetch<User>('/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({ username }),
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(authQueryKeys.me(), data)
      queryClient.invalidateQueries({ queryKey: userQueryKeys.all })
    },
  })
}

export function useRevokeOtherSessions() {
  return useMutation({
    mutationFn: () =>
      clientFetch('/auth/sessions/revoke-others', { method: 'POST' }),
  })
}

export function useChangePassword() {
  return useMutation({
    mutationFn: ({
      currentPassword,
      newPassword,
    }: {
      currentPassword: string
      newPassword: string
    }) =>
      clientFetch('/auth/password', {
        method: 'PUT',
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      }),
  })
}
