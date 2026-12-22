/**
 * When a repeating task comes round again: the same rules as the backend's Recurrence.java, for the
 * calendar's future occurrences and the quick-add bar. Change both together.
 * Dates are in the browser's time zone, which is the zone the backend uses for the user.
 */

export type RepeatUnit = 'DAY' | 'WEEK' | 'MONTH' | 'YEAR'
export type Weekday = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY'

export interface Repeat {
  unit: RepeatUnit
  /** 1 = every day/week/month/year, 2 = every other one */
  every: number
  /** WEEK only; empty means the due date's weekday */
  weekdays?: Weekday[] | null
  /** MONTH only, 1-31; a short month uses its last day */
  monthDay?: number | null
}

/** Monday first, as the backend sorts them */
export const WEEKDAYS: Weekday[] = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY']
export const WORKDAYS: Weekday[] = WEEKDAYS.slice(0, 5)

/** Date.getDay() (0 = Sunday) as a Weekday */
export const weekdayOf = (d: Date): Weekday => WEEKDAYS[(d.getDay() + 6) % 7]

const daysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate()

function addDays(d: Date, n: number): Date {
  const out = new Date(d)
  out.setDate(out.getDate() + n)
  return out
}

/** Monday of the week the date is in, at the date's time */
function mondayOf(d: Date): Date {
  return addDays(d, -((d.getDay() + 6) % 7))
}

function step(rule: Repeat, from: Date): Date {
  switch (rule.unit) {
    case 'DAY':
      return addDays(from, rule.every)
    case 'WEEK': {
      if (!rule.weekdays?.length) return addDays(from, 7 * rule.every)
      const anchor = mondayOf(from)
      let day = from
      for (;;) {
        day = addDays(day, 1)
        const weeks = Math.round((mondayOf(day).getTime() - anchor.getTime()) / (7 * 86_400_000))
        if (weeks % rule.every === 0 && rule.weekdays.includes(weekdayOf(day))) return day
      }
    }
    case 'MONTH': {
      const target = rule.monthDay ?? from.getDate()
      const month = from.getMonth() + rule.every
      const year = from.getFullYear() + Math.floor(month / 12)
      const m = ((month % 12) + 12) % 12
      const out = new Date(from)
      out.setFullYear(year, m, Math.min(target, daysInMonth(year, m)))
      return out
    }
    case 'YEAR': {
      const out = new Date(from)
      const year = from.getFullYear() + rule.every
      out.setFullYear(year, from.getMonth(), Math.min(from.getDate(), daysInMonth(year, from.getMonth())))
      return out
    }
  }
}

/** The first occurrence after due that is also after now. */
export function nextOccurrence(rule: Repeat, due: Date, now: Date): Date {
  let current = due
  for (let i = 0; i < 5000; i++) {
    current = step(rule, current)
    if (current.getTime() > now.getTime()) return current
  }
  throw new Error('No next occurrence found')
}

/** due and the occurrences after it that fall in [from, to), at most max of them. */
export function occurrencesBetween(rule: Repeat, due: Date, from: Date, to: Date, max = 62): Date[] {
  const out: Date[] = []
  let current = due
  for (let i = 0; i < 2000 && current.getTime() < to.getTime() && out.length < max; i++) {
    if (current.getTime() >= from.getTime()) out.push(current)
    current = step(rule, current)
  }
  return out
}

const SHORT: Record<Weekday, string> = {
  MONDAY: 'Mon', TUESDAY: 'Tue', WEDNESDAY: 'Wed', THURSDAY: 'Thu', FRIDAY: 'Fri', SATURDAY: 'Sat', SUNDAY: 'Sun',
}

export function ordinal(n: number): string {
  const tens = n % 100
  if (tens >= 11 && tens <= 13) return `${n}th`
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
}

/** "Every day", "Every weekday", "Every 2 weeks on Mon, Thu", "Every month on the 1st", "Every year" */
export function describeRepeat(rule: Repeat): string {
  const unit = { DAY: 'day', WEEK: 'week', MONTH: 'month', YEAR: 'year' }[rule.unit]
  const base = rule.every === 1 ? `Every ${unit}` : rule.every === 2 ? `Every other ${unit}` : `Every ${rule.every} ${unit}s`
  if (rule.unit === 'WEEK' && rule.weekdays?.length) {
    const days = [...rule.weekdays].sort((a, b) => WEEKDAYS.indexOf(a) - WEEKDAYS.indexOf(b))
    if (rule.every === 1 && days.length === 5 && WORKDAYS.every((d) => days.includes(d))) return 'Every weekday'
    if (rule.every === 1 && days.length === 7) return 'Every day'
    return `${rule.every === 1 ? 'Every' : base + ' on'} ${days.map((d) => SHORT[d]).join(', ')}`
  }
  if (rule.unit === 'MONTH' && rule.monthDay) return `${base} on the ${ordinal(rule.monthDay)}`
  return base
}
