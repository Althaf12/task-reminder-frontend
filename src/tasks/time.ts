/** <input type="datetime-local"> works in local time without a zone; the API uses UTC instants. */
export function toLocalInput(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function fromLocalInput(value: string): string | null {
  return value ? new Date(value).toISOString() : null
}

const dayMs = 86_400_000

/** "Today 14:30", "Tomorrow 09:00", "Mon 3 Feb 18:00", with the year only when it differs. */
export function formatWhen(iso: string): string {
  const d = new Date(iso)
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const time = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
  const diffDays = Math.floor((d.getTime() - startOfToday) / dayMs)
  if (diffDays === 0) return `Today ${time}`
  if (diffDays === 1) return `Tomorrow ${time}`
  if (diffDays === -1) return `Yesterday ${time}`
  const date = d.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
  })
  return `${date} ${time}`
}

export function isOverdue(iso: string | null): boolean {
  return !!iso && new Date(iso).getTime() < Date.now()
}

/** Snooze choices: 10 minutes, an hour, tonight at 8 (while that is still ahead), tomorrow at 9. */
export function snoozeChoices(now = new Date()): { label: string; until: Date }[] {
  const tonight = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 20, 0)
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9, 0)
  return [
    { label: '10 minutes', until: new Date(now.getTime() + 10 * 60_000) },
    { label: '1 hour', until: new Date(now.getTime() + 60 * 60_000) },
    ...(tonight.getTime() - now.getTime() > 60 * 60_000 ? [{ label: 'Tonight, 8 pm', until: tonight }] : []),
    { label: 'Tomorrow, 9 am', until: tomorrow },
  ]
}
