import { authFetch } from '../auth/httpClient'
import type { DueReminder, GoogleStatus, Integrations, Preferences, SharedList, Stats, Task, TaskInput, TaskStatus } from './types'

/** The home list, or with listId all of that shared list's tasks */
export function listTasks(status?: TaskStatus, listId?: string): Promise<Task[]> {
  const params = new URLSearchParams()
  if (status) params.set('status', status)
  if (listId) params.set('list', listId)
  const query = params.toString()
  return authFetch<Task[]>(`/v1/tasks${query ? `?${query}` : ''}`)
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

export function toggleChecklistItem(taskId: string, itemId: string): Promise<Task> {
  return authFetch<Task>(`/v1/tasks/${taskId}/checklist/${itemId}/toggle`, { method: 'POST' })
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

/** Dismisses the reminder and sets a new one at until */
export function snoozeReminder(reminderId: string, until: Date): Promise<Task> {
  return authFetch<Task>(`/v1/reminders/${reminderId}/snooze`, { method: 'POST', body: JSON.stringify({ until: until.toISOString() }) })
}

export function getPreferences(): Promise<Preferences> {
  return authFetch<Preferences>('/v1/preferences')
}

export function updatePreferences(changes: Partial<Preferences>): Promise<Preferences> {
  return authFetch<Preferences>('/v1/preferences', { method: 'PUT', body: JSON.stringify(changes) })
}

/** Records the visit, as the other apps do, with the browser's time zone for the morning email and the name list members see. */
export async function syncUser(email: string, name?: string): Promise<void> {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  await authFetch('/user', { method: 'POST', body: JSON.stringify({ email, timeZone, name }) })
}

// Shared lists

export function listLists(): Promise<SharedList[]> {
  return authFetch<SharedList[]>('/v1/lists')
}

export function createList(name: string): Promise<SharedList> {
  return authFetch<SharedList>('/v1/lists', { method: 'POST', body: JSON.stringify({ name }) })
}

export function renameList(id: string, name: string): Promise<SharedList> {
  return authFetch<SharedList>(`/v1/lists/${id}`, { method: 'PUT', body: JSON.stringify({ name }) })
}

export async function deleteList(id: string): Promise<void> {
  await authFetch(`/v1/lists/${id}`, { method: 'DELETE' })
}

/** A new invite link's secret; the old link stops working */
export function createInvite(id: string): Promise<{ token: string; expiresAt: string }> {
  return authFetch(`/v1/lists/${id}/invite`, { method: 'POST' })
}

export async function stopInvite(id: string): Promise<void> {
  await authFetch(`/v1/lists/${id}/invite`, { method: 'DELETE' })
}

export function joinList(token: string): Promise<SharedList> {
  return authFetch<SharedList>('/v1/lists/join', { method: 'POST', body: JSON.stringify({ token }) })
}

/** Removes a member, or leaves the list when memberId is the user's own id */
export async function removeMember(id: string, memberId: string): Promise<void> {
  await authFetch(`/v1/lists/${id}/members/${encodeURIComponent(memberId)}`, { method: 'DELETE' })
}

// Streaks and the weekly review

export function getStats(): Promise<Stats> {
  return authFetch<Stats>('/v1/stats')
}

// Calendars

export function getIntegrations(): Promise<Integrations> {
  return authFetch<Integrations>('/v1/integrations')
}

/** A new private calendar feed link (the old one stops working) */
export function createFeed(): Promise<{ url: string }> {
  return authFetch('/v1/feed', { method: 'POST' })
}

export async function deleteFeed(): Promise<void> {
  await authFetch('/v1/feed', { method: 'DELETE' })
}

/** Google's consent page */
export function googleConnectUrl(): Promise<{ url: string }> {
  return authFetch('/v1/google/connect')
}

export function syncGoogle(): Promise<GoogleStatus> {
  return authFetch<GoogleStatus>('/v1/google/sync', { method: 'POST' })
}

export async function disconnectGoogle(): Promise<void> {
  await authFetch('/v1/google', { method: 'DELETE' })
}
