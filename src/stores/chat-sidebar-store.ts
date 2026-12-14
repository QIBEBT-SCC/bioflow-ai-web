'use client'

import { create } from 'zustand'
import { devtools, persist } from 'zustand/middleware'

const CHAT_SIDEBAR_STORAGE_KEY = 'chat-sidebar'
const CHAT_SIDEBAR_OPEN_STORAGE_KEY = 'chat-sidebar-open'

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

function readOpenState(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return (
      window.sessionStorage.getItem(CHAT_SIDEBAR_OPEN_STORAGE_KEY) === 'true'
    )
  } catch {
    return false
  }
}

function writeOpenState(isOpen: boolean): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(CHAT_SIDEBAR_OPEN_STORAGE_KEY, String(isOpen))
  } catch {}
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

function withPersistedSnapshot(
  state: ChatSidebarState,
  update: (snapshot: PersistedSnapshot) => Partial<PersistedSnapshot>,
): Partial<ChatSidebarState> {
  const snapshot = readPersistedSnapshot({
    ownerId: state.ownerId,
    sessions: state.sessions,
  })
  return {
    ownerId: snapshot.ownerId,
    sessions: snapshot.sessions,
    ...update(snapshot),
  }
}

export const useChatSidebarStore = create<ChatSidebarState>()(
  devtools(
    persist(
      (set, get) => ({
        isOpen: false,
        ownerId: null,
        sessions: {},
        toggle: () =>
          set((state) => {
            const next = !state.isOpen
            writeOpenState(next)
            return { isOpen: next }
          }),
        open: () => {
          writeOpenState(true)
          set({ isOpen: true })
        },
        close: () => {
          writeOpenState(false)
          set({ isOpen: false })
        },
        setSessionId: (scopeKey, id) =>
          set((state) =>
            withPersistedSnapshot(state, (snapshot) => ({
              sessions: {
                ...snapshot.sessions,
                [scopeKey]: id,
              },
            })),
          ),
        clearSession: (scopeKey) =>
          set((state) =>
            withPersistedSnapshot(state, (snapshot) => ({
              sessions: {
                ...snapshot.sessions,
                [scopeKey]: null,
              },
            })),
          ),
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
          ownerId: state.ownerId,
          sessions: state.sessions,
        }),
        merge: (persistedState, currentState) => {
          const persisted = persistedState as Partial<PersistedSnapshot> | null
          if (!persisted) {
            if (
              currentState.ownerId === null &&
              sessionsEqual(currentState.sessions, {})
            ) {
              return currentState
            }
            return {
              ...currentState,
              ownerId: null,
              sessions: {},
            }
          }
          const nextOwnerId =
            'ownerId' in persisted
              ? normalizeOwnerId(persisted.ownerId)
              : currentState.ownerId
          const nextSessions = isSessionsRecord(persisted.sessions)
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
        },
      },
    ),
    { name: 'chat-sidebar-store' },
  ),
)

function syncChatSidebarFromStorage(): void {
  if (typeof window === 'undefined') return
  void useChatSidebarStore.persist.rehydrate()
}

const STORAGE_SYNC_SYMBOL = Symbol.for('bioflow.chatSidebarStorageSync')

if (typeof window !== 'undefined') {
  if (readOpenState()) {
    useChatSidebarStore.setState({ isOpen: true })
  }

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
