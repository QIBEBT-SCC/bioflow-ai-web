'use client'

import { create } from 'zustand'
import { devtools, persist } from 'zustand/middleware'
import type { ExecutionMode } from '@/types/agent'

const CHAT_SIDEBAR_STORAGE_KEY = 'chat-sidebar'
const CHAT_SIDEBAR_OPEN_STORAGE_KEY = 'chat-sidebar-open'

type SessionMap = Record<string, string | null>

interface PersistedSnapshot {
  executionMode: ExecutionMode
  ownerId: string | null
  sessions: SessionMap
}

const defaultSnapshot: PersistedSnapshot = {
  ownerId: null,
  sessions: {},
  executionMode: 'auto',
}

interface ChatSidebarState extends PersistedSnapshot {
  isOpen: boolean
  setExecutionMode: (mode: ExecutionMode) => void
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

function normalizeSnapshot(
  state: Partial<PersistedSnapshot>,
  fallback: PersistedSnapshot,
): PersistedSnapshot {
  return {
    ownerId:
      'ownerId' in state ? normalizeOwnerId(state.ownerId) : fallback.ownerId,
    sessions: isSessionsRecord(state.sessions)
      ? state.sessions
      : fallback.sessions,
    executionMode:
      state.executionMode === 'auto-executor' ? 'auto-executor' : 'auto',
  }
}

function readPersistedSnapshot(fallback: PersistedSnapshot): PersistedSnapshot {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(CHAT_SIDEBAR_STORAGE_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as {
      state?: Partial<PersistedSnapshot>
    } | null
    const state = parsed?.state
    if (!state || typeof state !== 'object') return fallback
    return normalizeSnapshot(state, fallback)
  } catch {
    return fallback
  }
}

function withPersistedSnapshot(
  state: ChatSidebarState,
  update: (snapshot: PersistedSnapshot) => Partial<PersistedSnapshot>,
): Partial<ChatSidebarState> {
  const snapshot = readPersistedSnapshot(state)
  return { ...snapshot, ...update(snapshot) }
}

export const useChatSidebarStore = create<ChatSidebarState>()(
  devtools(
    persist(
      (set, get) => ({
        ...defaultSnapshot,
        setExecutionMode: (executionMode) =>
          set((state) =>
            withPersistedSnapshot(state, () => ({ executionMode })),
          ),
        isOpen: false,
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
          const snapshot = readPersistedSnapshot(current)
          if (current.ownerId === userId && snapshot.ownerId === userId) {
            return
          }
          if (snapshot.ownerId !== null && snapshot.ownerId !== userId) {
            set({ ...defaultSnapshot, ownerId: userId })
            return
          }
          set({ ...snapshot, ownerId: userId })
        },
        resetSessions: () => set(defaultSnapshot),
      }),
      {
        name: CHAT_SIDEBAR_STORAGE_KEY,
        partialize: (state) => ({
          executionMode: state.executionMode,
          ownerId: state.ownerId,
          sessions: state.sessions,
        }),
        merge: (persistedState, currentState) => {
          const persisted = persistedState as Partial<PersistedSnapshot> | null
          const next = persisted
            ? normalizeSnapshot(persisted, currentState)
            : defaultSnapshot
          if (
            currentState.ownerId === next.ownerId &&
            currentState.executionMode === next.executionMode &&
            sessionsEqual(currentState.sessions, next.sessions)
          )
            return currentState
          return { ...currentState, ...next }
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
