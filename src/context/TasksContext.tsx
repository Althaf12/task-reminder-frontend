import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'

interface TasksContextValue {
  /** Bumped after any change, so lists and the reminder check reload */
  version: number
  changed: () => void
}

const TasksContext = createContext<TasksContextValue | undefined>(undefined)

export function TasksProvider({ children }: { children: ReactNode }) {
  const [version, setVersion] = useState(0)
  const changed = useCallback(() => setVersion((v) => v + 1), [])
  return <TasksContext.Provider value={{ version, changed }}>{children}</TasksContext.Provider>
}

export function useTasks(): TasksContextValue {
  const ctx = useContext(TasksContext)
  if (!ctx) throw new Error('useTasks must be used inside <TasksProvider>')
  return ctx
}
