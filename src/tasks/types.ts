import type { Repeat } from './recurrence'

export type { Repeat } from './recurrence'

export type Priority = 'LOW' | 'MEDIUM' | 'HIGH'
export type TaskStatus = 'OPEN' | 'DONE'

/** One moment to be reminded. Shown from remindAt until dismissed or the task is done. */
export interface Reminder {
  id: string
  remindAt: string
  dismissedAt: string | null
}

/** A task another one waits on. */
export interface Dependency {
  id: string
  title: string
  status: TaskStatus
}

/** One step of a task. */
export interface ChecklistItem {
  id: string
  title: string
  done: boolean
}

/** A task as the backend returns it. Times are ISO-8601 UTC instants. */
export interface Task {
  id: string
  title: string
  notes: string | null
  /** The user's own grouping (Household, Office, ...), or null */
  category: string | null
  priority: Priority
  status: TaskStatus
  dueAt: string | null
  /** Earliest first */
  reminders: Reminder[]
  /** Tasks this one waits on */
  dependsOn: Dependency[]
  /** How it repeats, or null */
  repeat: Repeat | null
  checklist: ChecklistItem[]
  /** The shared list it is on, or null for a private task */
  listId: string | null
  /** Who created it */
  ownerId: string
  /** The list member it is given to */
  assigneeId: string | null
  completedAt: string | null
  completedBy: string | null
  createdAt: string
  updatedAt: string
  version: number
}

export interface TaskInput {
  title: string
  notes?: string | null
  category?: string | null
  priority?: Priority
  dueAt?: string | null
  /** The full list of reminder times. Times left out are removed. */
  reminders?: string[]
  /** Ids of the tasks this one waits on, the full list */
  dependsOn?: string[]
  repeat?: Repeat | null
  /** The full checklist; items keep their id */
  checklist?: { id?: string; title: string; done: boolean }[]
  listId?: string | null
  assigneeId?: string | null
}

export interface ListMember {
  userId: string
  name: string
  owner: boolean
}

/** A shared list. role is the signed-in user's. */
export interface SharedList {
  id: string
  name: string
  ownerId: string
  role: 'OWNER' | 'MEMBER'
  members: ListMember[]
  inviteActive: boolean
  inviteExpiresAt: string | null
}

export interface Stats {
  streak: number
  bestStreak: number
  doneToday: number
  week: {
    /** Monday, YYYY-MM-DD */
    start: string
    days: { date: string; done: number }[]
    done: number
    lastWeekDone: number
    added: number
    categories: { category: string | null; done: number }[]
  }
  overdue: number
  slipped: Task[]
}

export interface GoogleStatus {
  available: boolean
  connected: boolean
  email: string | null
  status: 'ACTIVE' | 'BROKEN' | null
  lastSyncAt: string | null
  lastError: string | null
}

export interface Integrations {
  feed: { active: boolean }
  google: GoogleStatus
}

/** A reminder whose time has come, with its task. */
export interface DueReminder {
  id: string
  remindAt: string
  task: Task
}

export interface Preferences {
  timeZone: string
  dailyDigest: boolean
  /** "09:00:00" */
  digestTime: string
  fontSize: FontSize
  /** Email a reminder the app has not shown, at its time */
  reminderEmail: boolean
}

/** Text size, with the same codes as Expense Tracker: 1rem is 13, 14 or 15px */
export type FontSize = 'S' | 'M' | 'L'

export const FONT_SIZE_OPTIONS: { code: FontSize; label: string }[] = [
  { code: 'S', label: 'Small' },
  { code: 'M', label: 'Medium' },
  { code: 'L', label: 'Large' },
]

export const MAX_REMINDERS = 10
export const MAX_CATEGORY = 50
export const MAX_CHECKLIST = 50

/** The tasks this one still waits on: those not done yet. */
export const waitingOn = (task: Task) => task.dependsOn.filter((d) => d.status === 'OPEN')

/** The next reminder still to come, if any. */
export function nextReminder(task: Task, now = Date.now()): Reminder | undefined {
  return task.reminders.find((r) => !r.dismissedAt && new Date(r.remindAt).getTime() > now)
}
