import { authFetch } from '../auth/httpClient'
import type { Task, TaskInput, TaskStatus } from './types'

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

export function dueReminders(): Promise<Task[]> {
  return authFetch<Task[]>('/v1/reminders/due')
}

export function dismissReminder(id: string): Promise<Task> {
  return authFetch<Task>(`/v1/tasks/${id}/dismiss-reminder`, { method: 'POST' })
}

/** Records the visit, as the other apps do. */
export async function syncUser(email: string): Promise<void> {
  await authFetch('/user', { method: 'POST', body: JSON.stringify({ email }) })
}
