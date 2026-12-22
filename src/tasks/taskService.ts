import { authFetch } from '../auth/httpClient'
import type { DueReminder, Preferences, Task, TaskInput, TaskStatus } from './types'

export function listTasks(status?: TaskStatus): Promise<Task[]> {
  return authFetch<Task[]>(`/v1/tasks${status ? `?status=${status}` : ''}`)
}

export function createTask(input: TaskInput): Promise<Task> {
  return authFetch<Task>('/v1/tasks', { method: 'POST', body: JSON.stringify(input) })
}

export function updateTask(id: string, input: TaskInput): Promise<Task> {
  return authFetch<Task>(`/v1/tasks/${id}`, { method: 'PUT', body: JSON.stringify(input) })
}

export async function deleteTask(id: string): Promise<void> {
  await authFetch(`/v1/tasks/${id}`, { method: 'DELETE' })
}

export function completeTask(id: string): Promise<Task> {
  return authFetch<Task>(`/v1/tasks/${id}/complete`, { method: 'POST' })
}

export function reopenTask(id: string): Promise<Task> {
  return authFetch<Task>(`/v1/tasks/${id}/reopen`, { method: 'POST' })
}

/** The categories the user has used, A to Z */
export function listCategories(): Promise<string[]> {
  return authFetch<string[]>('/v1/categories')
}

export function dueReminders(): Promise<DueReminder[]> {
  return authFetch<DueReminder[]>('/v1/reminders/due')
}

export function dismissReminder(reminderId: string): Promise<DueReminder> {
  return authFetch<DueReminder>(`/v1/reminders/${reminderId}/dismiss`, { method: 'POST' })
}

export function getPreferences(): Promise<Preferences> {
  return authFetch<Preferences>('/v1/preferences')
}

export function updatePreferences(changes: Partial<Preferences>): Promise<Preferences> {
  return authFetch<Preferences>('/v1/preferences', { method: 'PUT', body: JSON.stringify(changes) })
}

/** Records the visit, as the other apps do, with the browser's time zone for the morning email. */
export async function syncUser(email: string): Promise<void> {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  await authFetch('/user', { method: 'POST', body: JSON.stringify({ email, timeZone }) })
}
