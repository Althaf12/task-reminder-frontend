import type { Repeat } from '../tasks/recurrence'
import { parseQuickAdd } from '../tasks/quickAdd'
import type { Priority } from '../tasks/types'
import { capitalise, closest } from './spokenText'
import { normaliseWhen } from './spokenWhen'

/**
 * The built-in engine that turns a spoken sentence into tasks. It is a set of rules that runs in the page:
 * no server, no AI service. "Add a task called improve the website under the category Eternivity, due Friday 9 pm"
 * gives the title, the category and the date. Words that fit nowhere go to the notes, for the user to check.
 */

export interface SpokenTask {
  title: string
  notes: string
  dueAt: Date | null
  category: string | null
  priority: Priority | null
  repeat: Repeat | null
  reminders: Date[]
  listId: string | null
}

export interface TaskContext {
  now?: Date
  /** Categories already in use, so "eternity" becomes "Eternivity" */
  categories?: readonly string[]
  lists?: readonly { id: string; name: string }[]
}

const ADD = '(?:add|create|make|set(?: up)?|put|note down|note|schedule|record|save|enter)'
const THING = '(?:tasks?|to[- ]?dos?|reminders?|items?|things?)'
const POLITE = /^[\s,.]*(?:(?:please|hey|hi|hello|ok|okay|so|um+|uh+|well|and|then|also|now|can you|could you|would you|i want you to|i(?:'d| would) like(?: you)? to|i want to)[\s,]+)*/i
const COMMAND = new RegExp(
  `^${ADD}\\s+(?:(?:me|in|down)\\s+)?(?:(?:a|an|the|another|one|more|new|my|this)\\s+)*${THING}\\b(?:\\s+(?:for me|to my list|on my list))?[\\s:,]*(?:(?:which is|that is|that says|saying|called|named|titled|name is|title is|with the (?:name|title)|to|for|about|of|as|is)\\s+)*`,
  'i',
)
const NEXT_TASK = new RegExp(
  `(?:^|[\\s,.;]+)(?:(?:and|then|also|plus)[\\s,]+)*(?=(?:please\\s+)?(?:${ADD}\\s+(?:(?:a|an|another|one more|new|one)\\s+)+${THING}\\b|another (?:task|one)\\b|remind me to\\b))`,
  'i',
)
const REMIND_ME = /^remind me\b\s*/i

/** Where one detail starts. The words up to the next one belong to it. */
type Detail = 'notes' | 'category' | 'due' | 'remind'

const JOIN = "(?:(?:and|with|also|it's|its|is|,|\\.)\\s*)*"
const DETAILS: [Detail, RegExp][] = [
  ['notes', new RegExp(`(?:^|[\\s,.])${JOIN}(?:(?:with|add|and)\\s+)?(?:an?\\s+|the\\s+|in the\\s+)?(?:notes?|description)\\s+(?:(?:is|are|as|saying|says|that says|that|should be)\\s+|:\\s*)`, 'gi')],
  ['notes', /(?:^|[\s,.])(?:and\s+)?(?:with|add)\s+(?:a\s+|the\s+)?(?:notes?|description)\b\s*:?\s*/gi],
  ['category', /(?:^|[\s,.])(?:(?:and|under|in|into|to|for|with|from|put it|the|a|its)\s+)*categor(?:y|ies)\b\s*:?\s*(?:(?:is|as|of|called|named|to|should be)\s+)*/gi],
  ['due', new RegExp(`(?:^|[\\s,.])${JOIN}(?:(?:the|a|its)\\s+)?(?:due|deadline)\\b(?:\\s+(?:date and time|date|time|day))?\\s*:?\\s*(?:(?:is|as|by|for|to|of|should be|will be|set to)\\s+)*`, 'gi')],
  ['due', /(?:^|[\s,.])(?:and\s+)?by\s+/gi],
  ['remind', /(?:^|[\s,.])(?:(?:and|also)\s+)*(?:(?:(?:with|set|add)\s+)?(?:a|an)?\s*reminders?|remind me)\b\s*(?:(?:is|as|for|me)\s+)*/gi],
]

const PRIORITY_WORDS: Record<string, Priority> = {
  highest: 'HIGH', high: 'HIGH', top: 'HIGH', urgent: 'HIGH', important: 'HIGH',
  normal: 'MEDIUM', medium: 'MEDIUM', low: 'LOW', lowest: 'LOW',
}
const PRIORITY = [
  /(?:^|[\s,.])(?:(?:and|with|as|at|make it|mark it|mark it as|set)\s+)*(?:(?:a|the|its)\s+)?priority\b\s*:?\s*(?:(?:is|as|of|to|should be)\s+)*(highest|high|top|urgent|important|normal|medium|lowest|low)\b/i,
  /(?:^|[\s,.])(?:(?:and|with|as|at|on|it's|it is|make it|mark it|mark it as|set)\s+)*(?:(?:a|the)\s+)?(highest|high|top|normal|medium|lowest|low)[\s-]+priority\b/i,
  /(?:^|[\s,.])(?:and\s+)?(?:it's|it is|this is|that's|mark (?:it|this)(?: as)?|make it)\s+(?:very\s+|really\s+)?(urgent|important)\b/i,
]

const BEFORE = /^(?:(?:at|for)\s+)?(\d+|an?|one|half an)\s+(minutes?|mins?|hours?|hrs?|days?)\s+(?:before(?:\s+(?:it|that|the due (?:date|time)))?|earlier|prior|ahead|in advance)\b/i

/** Marks a cut, so the words on either side do not run together */
const CUT = '\uE000'

const tidy = (s: string) =>
  s
    .replace(new RegExp(CUT, 'g'), ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,.;:"'“”-]+|[\s,.;:"“”-]+$/g, '')
    .replace(/(?:[\s,]+(?:and|with|on|by|for|at|the|a|an|to|in|under|as|is|its|it's|also))+$/i, '')
    .replace(/^(?:(?:and|also|on|by|at|under|as)[\s,]+)+/i, '')
    .replace(/[\s,.;:]+$/g, '')
    .trim()

/** Whether the words start with a day or a time, so "by Friday" is a due date and "by train" is not. */
function startsWithWhen(words: string, now: Date): boolean {
  const first = words.replace(/^(?:on|at|in|the)\s+/i, '').split(/\s+/)[0]?.toLowerCase()
  if (!first) return false
  const read = parseQuickAdd(words.split(/\s+/).slice(0, 7).join(' '), now)
  if (!read.dueAt && !read.repeat) return false
  const left = read.rest.replace(/^(?:on|at|in|the)\s+/i, '').split(/\s+/)[0]?.toLowerCase()
  return left !== first
}

function when(words: string, now: Date) {
  const read = parseQuickAdd(words, now)
  let dueAt = read.dueAt
  // "today" with no time means some time today, not nine this morning
  if (dueAt && !read.repeat && dueAt.getTime() <= now.getTime() && dueAt.toDateString() === now.toDateString()) {
    const evening = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 20, 0)
    const hasTime = /\d\s*(?:am|pm)\b|\d:\d\d|\bat \d/i.test(words)
    if (!hasTime) dueAt = evening.getTime() > now.getTime() ? evening : new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59)
  }
  return { dueAt, repeat: read.repeat, rest: tidy(read.rest) }
}

function parseOne(input: string, ctx: Required<TaskContext>): SpokenTask {
  const { now, categories, lists } = ctx
  const task: SpokenTask = { title: '', notes: '', dueAt: null, category: null, priority: null, repeat: null, reminders: [], listId: null }
  const extras: string[] = []
  let text = normaliseWhen(input, now)
    .replace(/[“”"]/g, '')
    .replace(/\b(?:and\s+)?(?:repeat(?:s|ing)?|recurring)\s+(?:it\s+)?(?=every|daily|weekly|monthly|yearly)/gi, '')
    .replace(POLITE, '')

  // "Create a high priority task to …"
  text = text.replace(new RegExp(`^(${ADD}\\s+(?:(?:a|an|another|new)\\s+)*)(high|normal|medium|low|urgent|important)(?:[ -]priority)?\\s+(?=${THING}\\b)`, 'i'), (_, start: string, level: string) => {
    task.priority = PRIORITY_WORDS[level.toLowerCase()]
    return start
  })

  // "Remind me to …" is a task with a reminder at its time
  let remindAtDue = false
  if (REMIND_ME.test(text)) {
    remindAtDue = true
    text = text.replace(REMIND_ME, '')
    const later = /^(.+?)\s+(?:to|that|about)\s+(.+)$/i.exec(text)
    if (!/^(?:to|that|about)\b/i.test(text) && later && startsWithWhen(later[1], now) && !when(later[1], now).rest) text = `${later[2]} due ${later[1]}`
    text = text.replace(/^(?:to|that|about)\s+/i, '')
  } else {
    const asReminder = new RegExp(`^${ADD}\\s+(?:(?:a|an|another|new)\\s+)*reminders?\\b`, 'i').test(text)
    const command = COMMAND.exec(text) ?? /^another (?:task|one)\b[\s:,]*(?:(?:called|named|to|for|is)\s+)*/i.exec(text)
    if (command) text = text.slice(command[0].length)
    else text = text.replace(/^(?:add|create|note down)\s+(?=\S)/i, '').replace(/^(?:i (?:need|have|want|must)(?: to)?|don't let me forget to|remember to)\s+/i, '')
    remindAtDue = asReminder
  }

  for (const pattern of task.priority ? [] : PRIORITY) {
    const m = pattern.exec(text)
    if (!m) continue
    task.priority = PRIORITY_WORDS[m[1].toLowerCase()]
    text = `${text.slice(0, m.index)} ${CUT} ${text.slice(m.index + m[0].length)}`
    break
  }

  // "on the Household list", for a shared list that exists
  if (lists.length) {
    text = text.replace(/(?:^|\s)(?:(?:and|put it|add it)\s+)*(?:on|to|in|into|under)\s+(?:(?:the|my|our)\s+)?(?:shared\s+)?((?:\S+\s+){1,4}?)list\b/i, (all, name: string) => {
      const list = closest(name, lists.map((l) => l.name))
      if (!list) return all
      task.listId = lists.find((l) => l.name === list)!.id
      return ` ${CUT} `
    })
  }

  // "under the Eternivity category": the name comes first
  text = text.replace(/(?:^|\s)(?:and\s+)?(?:under|in|into|for|with)\s+(?:(?:the|my|a)\s+)?((?:(?!(?:under|in|into|the|category|a|my)\b)[\p{L}\p{N}&'-]+\s+){1,3})category\b(?!\s+(?:is|as|called|named)\b)/iu, (_, name: string) => {
    task.category = nameCategory(tidy(name), categories)
    return ` ${CUT} `
  })
  // "under Eternivity", for a category that exists
  if (!task.category) {
    text = text.replace(/(?:^|\s)under\s+(?:the\s+)?(?!categor)([\p{L}\p{N}&'-]+(?:\s+[\p{L}\p{N}&'-]+)?)/iu, (all, said: string) => {
      const [one] = said.split(/\s+/)
      const both = closest(said, categories)
      const found = both ?? closest(one, categories)
      if (!found) return all
      task.category = found
      return ` ${CUT} ${both ? '' : said.slice(one.length)}`
    })
  }

  // Split what is left at each detail
  const marks: { kind: Detail; at: number; from: number }[] = []
  for (const [kind, pattern] of DETAILS) {
    for (const m of text.matchAll(pattern)) {
      const from = m.index + m[0].length
      const after = text.slice(from)
      if ((kind === 'due' && !startsWithWhen(after, now)) || (kind === 'remind' && !BEFORE.test(after) && !startsWithWhen(after, now))) continue
      if (kind === 'category' && !/^[\p{L}\p{N}]/u.test(after)) continue
      if (!marks.some((x) => m.index < x.from && from > x.at)) marks.push({ kind, at: m.index, from })
    }
  }
  marks.sort((a, b) => a.at - b.at)
  const head = text.slice(0, marks[0]?.at ?? text.length)

  let before: number | null = null
  const loose: string[] = []
  marks.forEach((mark, i) => {
    const words = text.slice(mark.from, marks[i + 1]?.at ?? text.length)
    if (mark.kind === 'notes') {
      extras.unshift(tidy(words))
      return
    }
    if (mark.kind === 'remind') {
      const ahead = BEFORE.exec(words.trim())
      if (ahead) {
        const n = /half/i.test(ahead[1]) ? 0.5 : /^\d/.test(ahead[1]) ? Number(ahead[1]) : 1
        before = n * (/^m/i.test(ahead[2]) ? 60_000 : /^h/i.test(ahead[2]) ? 3_600_000 : 86_400_000)
        extras.push(tidy(words.trim().slice(ahead[0].length)))
      } else {
        const read = when(words, now)
        if (read.dueAt) task.reminders.push(read.dueAt)
        extras.push(read.rest)
      }
      return
    }
    // The name of a category can run straight into the date: "category home Friday 9 pm"
    const [value, ...more] = words.split(CUT)
    loose.push(...more)
    const read = when(value, now)
    task.dueAt ??= read.dueAt
    task.repeat ??= read.repeat
    if (mark.kind === 'due') extras.push(read.rest)
    else if (read.rest) {
      const known = knownPrefix(read.rest, categories)
      task.category ??= known?.name ?? nameCategory(read.rest.split(/[,.;]/)[0].split(/\s+/).slice(0, 3).join(' '), categories)
      const used = known?.words ?? Math.min(3, read.rest.split(/[,.;]/)[0].split(/\s+/).length)
      extras.push(tidy(read.rest.split(/\s+/).slice(used).join(' ')))
    }
  })

  const [first, ...afterCut] = head.split(CUT)
  // With a due date of its own, a day in the title belongs to the title ("Monday report, due Friday")
  if (task.dueAt) task.title = tidy(first)
  else {
    const read = when(first, now)
    task.dueAt = read.dueAt
    task.repeat ??= read.repeat
    task.title = read.rest
  }
  for (const words of [...afterCut, ...loose]) {
    const read = when(words, now)
    if (!task.dueAt) task.dueAt = read.dueAt
    task.repeat ??= read.repeat
    if (task.title) extras.push(read.rest)
    else task.title = read.rest
  }

  if (task.dueAt) {
    if (before !== null) task.reminders.push(new Date(task.dueAt.getTime() - before))
    else if (remindAtDue && !task.reminders.length) task.reminders.push(task.dueAt)
  } else if (remindAtDue && task.reminders.length) task.dueAt = task.reminders[0]

  task.title = capitalise(task.title).slice(0, 200)
  task.notes = extras.map((words) => words.replace(/^(?:and\s+)?notes?\s+/i, '')).filter(Boolean).map(capitalise).join('\n').slice(0, 2000)
  return task
}

/** The known category at the start of the words, and how many words it took. */
function knownPrefix(words: string, categories: readonly string[]): { name: string; words: number } | null {
  const parts = words.split(/\s+/)
  for (let n = Math.min(4, parts.length); n > 0; n--) {
    const name = closest(parts.slice(0, n).join(' '), categories)
    if (name) return { name, words: n }
  }
  return null
}

const nameCategory = (said: string, categories: readonly string[]) => (said ? (closest(said, categories) ?? capitalise(said).slice(0, 50)) : null)

/**
 * Every task in what was said. A sentence with details but no title ("make it Friday 6 pm, high priority")
 * gives one task with an empty title: the caller applies it to the task before.
 */
export function parseSpokenTasks(said: string, context: TaskContext = {}): SpokenTask[] {
  const ctx = { now: context.now ?? new Date(), categories: context.categories ?? [], lists: context.lists ?? [] }
  const parts: string[] = []
  let rest = said.trim().replace(POLITE, '')
  while (rest) {
    // Look past this task's own command for the start of the next
    const m = NEXT_TASK.exec(rest.slice(8))
    if (!m) break
    parts.push(rest.slice(0, 8 + m.index))
    rest = rest.slice(8 + m.index + m[0].length)
  }
  if (rest) parts.push(rest)
  return parts.map((part) => parseOne(part, ctx)).filter((t) => t.title || t.dueAt || t.category || t.priority || t.repeat || t.notes || t.reminders.length || t.listId)
}

const CHANGE = /^(?:(?:no|sorry|actually|oh|wait|and|also|please|then)[\s,]+)*(?:(?:make|change|set|move|put|mark)\s+(?:it|this|that|the (?:date|time|due date|day))\s*(?:(?:to|for|on|as|at|due)\s+)*)?/i

const CLOCK = /\b(?:at\s+)?\d{1,2}(?::\d{2})?\s*(?:am|pm)\b|\b(?:at\s+)?\d{1,2}:\d{2}\b|\bat\s+\d{1,2}\b/gi

/** "Make it 7 pm" keeps the day, and "make it Saturday" keeps the time. */
function mergeDue(old: Date, found: Date, said: string, now: Date): Date {
  const words = normaliseWhen(said, now)
  const hasTime = words.search(CLOCK) >= 0 || /\bin \d+ (?:min|hour|hr)/i.test(words)
  const hasDay = !!parseQuickAdd(words.replace(CLOCK, ' '), now).dueAt
  if (hasTime && hasDay) return found
  const [day, time] = hasTime ? [old, found] : [found, old]
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), time.getHours(), time.getMinutes())
}

/**
 * The answer to "what is the task?", or a change to a task already heard. Returns the task with the new details,
 * or null when the words are a task of their own.
 */
export function amendTask(task: SpokenTask, said: string, context: TaskContext = {}): SpokenTask | null {
  const retitle = /^(?:(?:no|sorry|actually)[\s,]+)*(?:(?:change|make)\s+)?(?:the\s+)?(?:title|name)\s+(?:(?:is|to|should be|as)\s+)?(.+)$/i.exec(said.trim())
  if (retitle && task.title) return { ...task, title: capitalise(tidy(retitle[1])) }
  const starts = new RegExp(`^(?:${POLITE.source.slice(1)})(?:${ADD}\\s+(?:(?:a|an|another|new|one)\\s+)*${THING}\\b|remind me\\b|another\\b)`, 'i').test(said.trim())
  if (starts && task.title) return null
  const changing = CHANGE.exec(said.trim())![0]
  const [found, more] = parseSpokenTasks(said.trim().slice(changing.length), context)
  if (!found || more) return null
  if (found.title && task.title) return null
  return {
    title: task.title || found.title,
    notes: [task.notes, found.notes].filter(Boolean).join('\n'),
    dueAt: found.dueAt && task.dueAt ? mergeDue(task.dueAt, found.dueAt, said, context.now ?? new Date()) : (found.dueAt ?? task.dueAt),
    category: found.category ?? task.category,
    priority: found.priority ?? task.priority,
    repeat: found.repeat ?? task.repeat,
    reminders: found.reminders.length ? found.reminders : task.reminders,
    listId: found.listId ?? task.listId,
  }
}

