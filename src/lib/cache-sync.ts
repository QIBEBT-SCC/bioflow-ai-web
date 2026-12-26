import type { QueryClient } from '@tanstack/react-query'
import { authQueryKeys, monitorQueryKeys } from '@/lib/query-keys'
import { useChatSidebarStore } from '@/stores/chat-sidebar-store'
import type { User } from '@/types/auth'

const CACHE_SYNC_CHANNEL_NAME = 'bioflow-cache-sync'
const TAB_ID =
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`

export type AuthChangeReason = 'logout' | 'expired' | 'login'

type CacheSyncMessage =
  | {
      type: 'invalidate'
      senderId: string
      queryKeys: readonly (readonly unknown[])[]
    }
  | {
      type: 'auth-changed'
      senderId: string
      reason: AuthChangeReason
      userId?: string
    }

let senderChannel: BroadcastChannel | null = null

function getSenderChannel(): BroadcastChannel | null {
  if (
    typeof window === 'undefined' ||
    typeof BroadcastChannel === 'undefined'
  ) {
    return null
  }
  if (!senderChannel) {
    try {
      senderChannel = new BroadcastChannel(CACHE_SYNC_CHANNEL_NAME)
    } catch {
      return null
    }
  }
  return senderChannel
}

function postMessageSafe(message: CacheSyncMessage): void {
  const channel = getSenderChannel()
  if (!channel) return
  try {
    channel.postMessage(message)
  } catch {
    senderChannel = null
  }
}

export function broadcastInvalidate(
  ...queryKeys: readonly (readonly unknown[])[]
): void {
  if (queryKeys.length === 0) return
  postMessageSafe({
    type: 'invalidate',
    senderId: TAB_ID,
    queryKeys,
  })
}

export async function invalidateAndBroadcast(
  queryClient: QueryClient,
  queryKeys: readonly (readonly unknown[])[],
): Promise<void> {
  broadcastInvalidate(...queryKeys)
  await Promise.all(
    queryKeys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  )
}

export function broadcastAuthChanged(
  reason: AuthChangeReason,
  userId?: string,
): void {
  postMessageSafe({
    type: 'auth-changed',
    senderId: TAB_ID,
    reason,
    ...(typeof userId === 'string' && userId.length > 0 ? { userId } : {}),
  })
}

export function subscribeCacheSync(queryClient: QueryClient): () => void {
  if (
    typeof window === 'undefined' ||
    typeof BroadcastChannel === 'undefined'
  ) {
    return () => undefined
  }

  let channel: BroadcastChannel
  try {
    channel = new BroadcastChannel(CACHE_SYNC_CHANNEL_NAME)
  } catch {
    return () => undefined
  }

  const handleMessage = (event: MessageEvent<unknown>) => {
    const data = event.data as Partial<CacheSyncMessage> | null
    if (!data || typeof data !== 'object' || data.senderId === TAB_ID) {
      return
    }

    if (data.type === 'invalidate') {
      if (!Array.isArray(data.queryKeys)) return
      for (const queryKey of data.queryKeys) {
        if (Array.isArray(queryKey)) {
          // Live monitors receive their own stream. Don't resume paused views from another tab.
          void queryClient.invalidateQueries({
            queryKey,
            refetchType:
              queryKey[0] === monitorQueryKeys.all[0] ? 'none' : 'active',
          })
        }
      }
      return
    }

    if (data.type === 'auth-changed') {
      if (data.reason === 'logout') {
        queryClient.clear()
        useChatSidebarStore.getState().resetSessions()
        return
      }
      if (data.reason === 'expired') {
        queryClient.clear()
        return
      }
      if (
        data.reason === 'login' &&
        typeof data.userId === 'string' &&
        data.userId.length > 0
      ) {
        const current = queryClient.getQueryData<User>(authQueryKeys.me())
        if (!current || current.email !== data.userId) {
          queryClient.clear()
          useChatSidebarStore.getState().syncOwner(data.userId)
          void queryClient.invalidateQueries({ queryKey: authQueryKeys.me() })
        }
      }
    }
  }

  channel.addEventListener('message', handleMessage)
  return () => {
    channel.removeEventListener('message', handleMessage)
    channel.close()
  }
}
