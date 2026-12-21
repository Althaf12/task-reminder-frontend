export type Priority = 'LOW' | 'MEDIUM' | 'HIGH'
export type TaskStatus = 'OPEN' | 'DONE'

/** A task as the backend returns it. Times are ISO-8601 UTC instants. */
export interface Task {
  id: string
  title: string
  notes: string | null
  priority: Priority
  status: TaskStatus
  dueAt: string | null
  remindAt: string | null
  reminderDismissedAt: string | null
  completedAt: string | null
  createdAt: string
  updatedAt: string
  version: number
}

export interface TaskInput {
  title: string
  notes?: string | null
  priority?: Priority
  dueAt?: string | null
  remindAt?: string | null
}
