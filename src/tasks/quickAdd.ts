import { describeRepeat, WEEKDAYS, WORKDAYS, weekdayOf, type Repeat, type Weekday } from './recurrence'
import { formatWhen } from './time'
import type { Priority } from './types'

/** One thing the quick-add bar understood, shown under it as a chip. */
export interface QuickChip {
  kind: 'when' | 'repeat' | 'category' | 'priority'
  label: string
}

export interface ParsedQuickAdd {
  /** What is left once the recognised parts are taken out */
  title: string
  /** The same, but empty when every word was recognised (the title is then the whole line) */
  rest: string
  dueAt: Date | null
  category: string | null
  priority: Priority | null
  repeat: Repeat | null
  chips: QuickChip[]
}

const DAY = '(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:s|nesday)?|thu(?:rs?(?:day)?)?|fri(?:day)?|sat(?:urday)?)'
const FULL_DAY = '(sunday|monday|tuesday|wednesday|thursday|friday|saturday)'
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const DAY_KEYS: Record<string, Weekday> = {
  mon: 'MONDAY', tue: 'TUESDAY', wed: 'WEDNESDAY', thu: 'THURSDAY', fri: 'FRIDAY', sat: 'SATURDAY', sun: 'SUNDAY',
}
const PRIORITIES: Record<string, Priority> = {
  high: 'HIGH', h: 'HIGH', '1': 'HIGH', normal: 'MEDIUM', medium: 'MEDIUM', m: 'MEDIUM', '2': 'MEDIUM', low: 'LOW', l: 'LOW', '3': 'LOW',
}
const PRIORITY_LABEL: Record<Priority, string> = { HIGH: 'High priority', MEDIUM: 'Normal priority', LOW: 'Low priority' }

const weekdayKey = (word: string): Weekday => DAY_KEYS[word.slice(0, 3).toLowerCase()]
const daysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate()
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const plusDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

/** 1-6 without am or pm is taken as the afternoon ("call at 5"). */
function hour24(hour: number, meridiem?: string): number {
  const m = meridiem?.toLowerCase()
  if (m === 'am') return hour === 12 ? 0 : hour
  if (m === 'pm') return hour < 12 ? hour + 12 : hour
  return hour >= 1 && hour <= 6 ? hour + 12 : hour
}

/** Whether day is a day the rule falls on (for the first occurrence of a new repeating task). */
function fallsOn(rule: Repeat, day: Date): boolean {
  if (rule.unit === 'WEEK' && rule.weekdays?.length) return rule.weekdays.includes(weekdayOf(day))
  if (rule.unit === 'MONTH' && rule.monthDay) {
    return day.getDate() === Math.min(rule.monthDay, daysInMonth(day.getFullYear(), day.getMonth()))
  }
  return true
}

/**
 * Reads a quick-add line such as "Pay rent every 1st 9am #home !high": the date and time, a repeat, a
 * #category and a !priority. Words it does not recognise stay in the title. Short day names count only
 * after on, next, this or every, so "Sat exam" stays a title.
 */
export function parseQuickAdd(input: string, now: Date = new Date()): ParsedQuickAdd {
  let text = input
  /** Finds the pattern, blanks it out of the text, and returns the match. */
  const take = (pattern: string | RegExp, flags = 'i'): RegExpExecArray | null => {
    const re = typeof pattern === 'string' ? new RegExp(pattern, flags) : pattern
    const m = re.exec(text)
    if (m) text = text.slice(0, m.index) + ' '.repeat(m[0].length) + text.slice(m.index + m[0].length)
    return m
  }

  let priority: Priority | null = null
  const p = take(/(?:^|\s)!(high|h|1|low|l|3|normal|medium|m|2)(?=\s|$)/i)
  if (p) priority = PRIORITIES[p[1].toLowerCase()]

  let category: string | null = null
  const c = take(/(?:^|\s)#([\p{L}\p{N}_-]+)/iu)
  if (c) category = c[1]

  let repeat: Repeat | null = null
  let m: RegExpExecArray | null
  if ((m = take('\\bevery\\s+(?:weekdays?|workdays?)\\b') ?? take('\\bweekdays\\b'))) {
    repeat = { unit: 'WEEK', every: 1, weekdays: [...WORKDAYS] }
  } else if ((m = take('\\bevery\\s+weekends?\\b'))) {
    repeat = { unit: 'WEEK', every: 1, weekdays: ['SATURDAY', 'SUNDAY'] }
  } else if ((m = take(`\\bevery\\s+(${DAY}(?:\\s*(?:,|and|&)\\s*${DAY})*)\\b`))) {
    const days = new Set((m[1].match(new RegExp(DAY, 'gi')) ?? []).map(weekdayKey))
    repeat = { unit: 'WEEK', every: 1, weekdays: WEEKDAYS.filter((d) => days.has(d)) }
  } else if ((m = take('\\bevery\\s+(\\d{1,2})(?:st|nd|rd|th)\\b(?:\\s+of\\s+(?:the|every)\\s+month)?'))) {
    const day = Number(m[1])
    if (day >= 1 && day <= 31) repeat = { unit: 'MONTH', every: 1, monthDay: day }
  } else if ((m = take('\\bevery\\s+(?:(other)\\s+|(\\d{1,3})\\s+)?(day|week|month|year)s?\\b'))) {
    const every = m[1] ? 2 : m[2] ? Math.max(1, Math.min(365, Number(m[2]))) : 1
    repeat = { unit: m[3].toUpperCase() as Repeat['unit'], every }
  } else if ((m = take('\\b(daily|weekly|monthly|yearly|annually)\\b'))) {
    const unit = { daily: 'DAY', weekly: 'WEEK', monthly: 'MONTH', yearly: 'YEAR', annually: 'YEAR' }[m[1].toLowerCase()]
    repeat = { unit: unit as Repeat['unit'], every: 1 }
  }
  if (repeat?.unit === 'MONTH' && !repeat.monthDay && (m = take('\\bon\\s+the\\s+(\\d{1,2})(?:st|nd|rd|th)\\b'))) {
    repeat = { ...repeat, monthDay: Math.min(31, Math.max(1, Number(m[1]))) }
  }

  const today = startOfDay(now)
  let date: Date | null = null
  let exact: Date | null = null
  let defaultHour = 9

  if ((m = take('\\bin\\s+(\\d{1,3}|an?|one)\\s+(min(?:ute)?s?|hours?|hrs?|days?|weeks?)\\b'))) {
    const n = /^\d+$/.test(m[1]) ? Number(m[1]) : 1
    const unit = m[2].toLowerCase()
    if (unit.startsWith('min')) exact = new Date(now.getTime() + n * 60_000)
    else if (unit.startsWith('h')) exact = new Date(now.getTime() + n * 3_600_000)
    else date = plusDays(today, unit.startsWith('w') ? 7 * n : n)
    exact?.setSeconds(0, 0)
  } else if ((m = take('\\b(today|tonight|tomorrow|tmrw?)\\b'))) {
    const word = m[1].toLowerCase()
    date = word === 'today' || word === 'tonight' ? today : plusDays(today, 1)
    if (word === 'tonight') defaultHour = 20
  } else if (take('\\bnext\\s+week\\b')) {
    date = plusDays(today, 7 - ((today.getDay() + 6) % 7))
  } else if ((m = take(`\\b(?:on\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}\\b(?:\\s+(\\d{4}))?`)) ||
             (m = take(`\\b(?:on\\s+)?${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4}))?`))) {
    const dayFirst = /^\d/.test(m[0].replace(/^on\s+/i, ''))
    const day = Number(dayFirst ? m[1] : m[2])
    const month = MONTHS.indexOf((dayFirst ? m[2] : m[1]).slice(0, 3).toLowerCase())
    date = dateOf(day, month, m[3] ? Number(m[3]) : null, today)
  } else if ((m = take('\\b(?:on\\s+)?(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?\\b'))) {
    const year = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : null
    date = dateOf(Number(m[1]), Number(m[2]) - 1, year, today)
  } else if ((m = take(`\\b(on|next|this)\\s+${DAY}\\b`)) || (m = take(`\\b()${FULL_DAY}\\b`))) {
    const target = WEEKDAYS.indexOf(weekdayKey(m[2]))
    const current = (today.getDay() + 6) % 7
    let ahead = (target - current + 7) % 7
    if (ahead === 0 && m[1].toLowerCase() === 'next') ahead = 7
    date = plusDays(today, ahead)
  }

  let time: { h: number; m: number } | null = null
  if ((m = take('\\b(?:at\\s+)?(\\d{1,2})[:.](\\d{2})\\s*(am|pm)?\\b'))) {
    const h = Number(m[1])
    const min = Number(m[2])
    if (h <= 23 && min <= 59) time = { h: h > 12 ? h : hour24(h, m[3]), m: min }
  } else if ((m = take('\\b(?:at\\s+)?(\\d{1,2})\\s*(am|pm)\\b'))) {
    const h = Number(m[1])
    if (h >= 1 && h <= 12) time = { h: hour24(h, m[2]), m: 0 }
  } else if ((m = take('\\bat\\s+(\\d{1,2})\\b'))) {
    const h = Number(m[1])
    if (h <= 23) time = { h: h > 12 ? h : hour24(h), m: 0 }
  } else if (take('\\b(?:noon|midday)\\b')) {
    time = { h: 12, m: 0 }
  } else if ((m = take('\\b(?:this|in\\s+the)\\s+(morning|afternoon|evening)\\b'))) {
    time = { h: { morning: 9, afternoon: 14, evening: 18 }[m[1].toLowerCase()]!, m: 0 }
  }

  const atTime = (day: Date) =>
    new Date(day.getFullYear(), day.getMonth(), day.getDate(), time?.h ?? defaultHour, time?.m ?? 0)

  let dueAt: Date | null = null
  if (exact) {
    dueAt = exact
  } else if (date) {
    dueAt = atTime(date)
  } else if (repeat) {
    // The first day the rule falls on whose time is still to come
    for (let i = 0; i < 400 && !dueAt; i++) {
      const candidate = atTime(plusDays(today, i))
      if (candidate.getTime() > now.getTime() && fallsOn(repeat, candidate)) dueAt = candidate
    }
  } else if (time) {
    dueAt = atTime(today)
    if (dueAt.getTime() <= now.getTime()) dueAt = atTime(plusDays(today, 1))
  }
  if (repeat?.unit === 'MONTH' && !repeat.monthDay && dueAt) repeat = { ...repeat, monthDay: dueAt.getDate() }

  const title = text.replace(/\s+/g, ' ').replace(/^[\s,;-]+|[\s,;-]+$/g, '').trim()
  const chips: QuickChip[] = []
  if (dueAt) chips.push({ kind: 'when', label: formatWhen(dueAt.toISOString()) })
  if (repeat) chips.push({ kind: 'repeat', label: describeRepeat(repeat) })
  if (category) chips.push({ kind: 'category', label: category })
  if (priority) chips.push({ kind: 'priority', label: PRIORITY_LABEL[priority] })
  return { title: title || input.trim(), rest: title, dueAt, category, priority, repeat, chips }
}

/** A day and month, this year, or next year once this year's has passed; null when there is no such date. */
function dateOf(day: number, month: number, year: number | null, today: Date): Date | null {
  if (month < 0 || month > 11) return null
  const y = year ?? today.getFullYear()
  if (day < 1 || day > daysInMonth(y, month)) return null
  const date = new Date(y, month, day)
  if (year === null && date.getTime() < today.getTime()) return new Date(y + 1, month, Math.min(day, daysInMonth(y + 1, month)))
  return date
}
