'use client'

import { create } from 'zustand'
import { devtools, persist } from 'zustand/middleware'

export const CHAT_SIDEBAR_STORAGE_KEY = 'chat-sidebar'

type SessionMap = Record<string, string | null>

interface PersistedSnapshot {
  ownerId: string | null
  sessions: SessionMap
}

interface ChatSidebarState {
  isOpen: boolean
  ownerId: string | null
  sessions: SessionMap
  toggle: () => void
  open: () => void
  close: () => void
  setSessionId: (scopeKey: string, id: string) => void
  clearSession: (scopeKey: string) => void
  syncOwner: (userId: string) => void
  resetSessions: () => void
}

function isSessionsRecord(value: unknown): value is SessionMap {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }
  return Object.values(value).every(
    (entry) => typeof entry === 'string' || entry === null,
  )
}

function normalizeOwnerId(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

function sessionsEqual(a: SessionMap, b: SessionMap): boolean {
  const keysA = Object.keys(a)
  const keysB = Object.keys(b)
  if (keysA.length !== keysB.length) return false
  return keysA.every((key) => Object.hasOwn(b, key) && a[key] === b[key])
}

function readPersistedSnapshot(fallback: PersistedSnapshot): PersistedSnapshot {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(CHAT_SIDEBAR_STORAGE_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as {
      state?: { ownerId?: unknown; sessions?: unknown }
    } | null
    const state = parsed?.state
    if (!state || typeof state !== 'object') return fallback
    const ownerId =
      'ownerId' in state ? normalizeOwnerId(state.ownerId) : fallback.ownerId
    const sessions = isSessionsRecord(state.sessions)
      ? { ...state.sessions }
      : fallback.sessions
    return { ownerId, sessions }
  } catch {
    return fallback
  }
}

let syncingFromStorage = false

export const useChatSidebarStore = create<ChatSidebarState>()(
  devtools(
    persist(
      (set, get) => ({
        isOpen: false,
        ownerId: null,
        sessions: {},
        toggle: () =>
          set((state) => {
            const snapshot = readPersistedSnapshot({
              ownerId: state.ownerId,
              sessions: state.sessions,
            })
            return {
              isOpen: !state.isOpen,
              ownerId: snapshot.ownerId,
              sessions: snapshot.sessions,
            }
          }),
        open: () =>
          set((state) => {
            const snapshot = readPersistedSnapshot({
              ownerId: state.ownerId,
              sessions: state.sessions,
            })
            return {
              isOpen: true,
              ownerId: snapshot.ownerId,
              sessions: snapshot.sessions,
            }
          }),
        close: () =>
          set((state) => {
            const snapshot = readPersistedSnapshot({
              ownerId: state.ownerId,
              sessions: state.sessions,
            })
            return {
              isOpen: false,
              ownerId: snapshot.ownerId,
              sessions: snapshot.sessions,
            }
          }),
        setSessionId: (scopeKey, id) =>
          set((state) => {
            const snapshot = readPersistedSnapshot({
              ownerId: state.ownerId,
              sessions: state.sessions,
            })
            return {
              ownerId: snapshot.ownerId,
              sessions: {
                ...snapshot.sessions,
                [scopeKey]: id,
              },
            }
          }),
        clearSession: (scopeKey) =>
          set((state) => {
            const snapshot = readPersistedSnapshot({
              ownerId: state.ownerId,
              sessions: state.sessions,
            })
            return {
              ownerId: snapshot.ownerId,
              sessions: {
                ...snapshot.sessions,
                [scopeKey]: null,
              },
            }
          }),
        syncOwner: (userId) => {
          const current = get()
          const snapshot = readPersistedSnapshot({
            ownerId: current.ownerId,
            sessions: current.sessions,
          })
          if (current.ownerId === userId && snapshot.ownerId === userId) {
            return
          }
          if (snapshot.ownerId !== null && snapshot.ownerId !== userId) {
            set({ ownerId: userId, sessions: {} })
            return
          }
          set({ ownerId: userId, sessions: snapshot.sessions })
        },
        resetSessions: () => set({ ownerId: null, sessions: {} }),
      }),
      {
        name: CHAT_SIDEBAR_STORAGE_KEY,
        partialize: (state) => ({
          isOpen: state.isOpen,
          ownerId: state.ownerId,
          sessions: state.sessions,
        }),
        merge: (persistedState, currentState) => {
          const persisted = persistedState as Partial<ChatSidebarState> | null
          if (syncingFromStorage) {
            const nextOwnerId = !persisted
              ? null
              : 'ownerId' in persisted
                ? normalizeOwnerId(persisted.ownerId)
                : currentState.ownerId
            const nextSessions = !persisted
              ? {}
              : isSessionsRecord(persisted.sessions)
                ? persisted.sessions
                : currentState.sessions
            if (
              currentState.ownerId === nextOwnerId &&
              sessionsEqual(currentState.sessions, nextSessions)
            ) {
              return currentState
            }
            return {
              ...currentState,
              ownerId: nextOwnerId,
              sessions: nextSessions,
            }
          }
          if (!persisted) return currentState
          return {
            ...currentState,
            isOpen:
              typeof persisted.isOpen === 'boolean'
                ? persisted.isOpen
                : currentState.isOpen,
            ownerId:
              'ownerId' in persisted
                ? normalizeOwnerId(persisted.ownerId)
                : currentState.ownerId,
            sessions: isSessionsRecord(persisted.sessions)
              ? persisted.sessions
              : currentState.sessions,
          }
        },
      },
    ),
    { name: 'chat-sidebar-store' },
  ),
)

/** Rehydrate persisted chat sessions from localStorage without overwriting local isOpen. */
export function syncChatSidebarFromStorage(): void {
  if (typeof window === 'undefined') return
  syncingFromStorage = true
  try {
    void useChatSidebarStore.persist.rehydrate()
  } finally {
    syncingFromStorage = false
  }
}

const STORAGE_SYNC_SYMBOL = Symbol.for('bioflow.chatSidebarStorageSync')

if (typeof window !== 'undefined') {
  const globalWindow = window as Window & {
    [STORAGE_SYNC_SYMBOL]?: AbortController
  }
  globalWindow[STORAGE_SYNC_SYMBOL]?.abort()
  const controller = new AbortController()
  globalWindow[STORAGE_SYNC_SYMBOL] = controller

  window.addEventListener(
    'storage',
    (event) => {
      if (event.key === null || event.key === CHAT_SIDEBAR_STORAGE_KEY) {
        syncChatSidebarFromStorage()
      }
    },
    { signal: controller.signal },
  )
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.visibilityState === 'visible') {
        syncChatSidebarFromStorage()
      }
    },
    { signal: controller.signal },
  )
}
