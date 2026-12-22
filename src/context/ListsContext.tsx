import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useAuth } from './AuthContext'
import { listLists } from '../tasks/taskService'
import type { SharedList } from '../tasks/types'

interface ListsContextValue {
  /** The shared lists the user is a member of, A to Z */
  lists: SharedList[]
  /** The signed-in user's id */
  me: string | null
  reload: () => Promise<void>
  listOf: (id: string | null) => SharedList | undefined
  /** A member's name, "You" for the user */
  nameOf: (listId: string | null, userId: string | null) => string | null
}

const ListsContext = createContext<ListsContextValue | undefined>(undefined)

export function ListsProvider({ children }: { children: ReactNode }) {
  const { session, isGuest, isAuthChecked } = useAuth()
  const [lists, setLists] = useState<SharedList[]>([])
  const me = isGuest ? null : (session?.userId ?? null)

  const reload = useCallback(async () => {
    try {
      setLists(await listLists())
    } catch {
      // Offline: keep what we had
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the lists once signed in
    if (isAuthChecked && !isGuest) void reload()
  }, [isAuthChecked, isGuest, reload])

  const value = useMemo<ListsContextValue>(() => {
    const listOf = (id: string | null) => (id ? lists.find((l) => l.id === id) : undefined)
    return {
      lists,
      me,
      reload,
      listOf,
      nameOf: (listId, userId) => {
        if (!userId) return null
        if (userId === me) return 'You'
        return listOf(listId)?.members.find((m) => m.userId === userId)?.name ?? 'Someone'
      },
    }
  }, [lists, me, reload])

  return <ListsContext.Provider value={value}>{children}</ListsContext.Provider>
}

export function useLists(): ListsContextValue {
  const ctx = useContext(ListsContext)
  if (!ctx) throw new Error('useLists must be used inside <ListsProvider>')
  return ctx
}
