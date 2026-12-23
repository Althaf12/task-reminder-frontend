import { NUMBER_WORD, numbersToDigits } from './spokenText'

/**
 * Rewrites the ways people say a day and time into the ones the quick-add bar reads:
 * "tomorrow evening at half past seven" becomes "tomorrow 7:30 pm", "day after tomorrow" becomes "in 2 days".
 */

const MONTH = '(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)'
const MONTH_NAMES = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
const DAY = '(?:today|tonight|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)'
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth',
  'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth']
const ORDINAL_VALUES: Record<string, number> = Object.fromEntries(ORDINALS.map((w, i) => [w, i + 1]))
for (let i = 1; i <= 9; i++) ORDINAL_VALUES[`twenty ${ORDINALS[i - 1]}`] = 20 + i
Object.assign(ORDINAL_VALUES, { thirtieth: 30, 'thirty first': 31 })
const ORDINAL = `(${Object.keys(ORDINAL_VALUES).sort((a, b) => b.length - a.length).join('|').replace(/ /g, '[ -]')})`
const ordinalValue = (word: string) => ORDINAL_VALUES[word.toLowerCase().replace('-', ' ')]

const PART_HOURS: Record<string, string> = { morning: '9 am', afternoon: '2 pm', evening: '6 pm', night: '8 pm' }

/** am or pm for an hour said with a part of the day: "9 at night", "5 in the evening" */
function meridiem(hour: number, part: string): 'am' | 'pm' {
  if (part === 'morning') return 'am'
  if (part === 'night') return hour < 5 ? 'am' : 'pm'
  return 'pm'
}
const withPart = (time: string, part: string) => {
  const hour = Number(time.split(':')[0])
  // Twelve at night is the end of that day, not its start
  if (part === 'night' && hour === 12) return '11:59 pm'
  return hour > 12 ? time : `${time} ${meridiem(hour, part)}`
}

const dayMonth = (d: Date) => `${d.getDate()} ${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`
const words = (text: string) => Number(numbersToDigits(text, false))
const re = (source: string) => new RegExp(source, 'gi')

export function normaliseWhen(input: string, now: Date = new Date()): string {
  const NUM = `(\\d{1,3}|${NUMBER_WORD}(?:[ -]${NUMBER_WORD})?|an?)`
  const count = (s: string) => (/^an?$/i.test(s) ? 1 : words(s.replace('-', ' ')))
  const TIME = '(\\d{1,2}(?::\\d{2})?)'
  let t = ` ${input} `

  // Clock times: "9 p.m.", "9:30 PM", "930 pm", "nine thirty pm", "half past nine", "nine o'clock"
  t = t.replace(/(\d)\s*([ap])\.?\s?m\b\.?/gi, (_, d: string, m: string) => `${d} ${m.toLowerCase()}m`)
  t = t.replace(re(`\\b(${NUMBER_WORD})(?:[ -](${NUMBER_WORD}(?:[ -]${NUMBER_WORD})?))?\\s+([ap])\\.?\\s?m\\b\\.?`), (all, h: string, m: string | undefined, ap: string) => {
    const hour = words(h)
    const minute = m ? words(m.replace('-', ' ')) : 0
    return hour >= 1 && hour <= 12 && minute < 60 ? `${hour}${m ? `:${String(minute).padStart(2, '0')}` : ''} ${ap.toLowerCase()}m` : all
  })
  t = t.replace(/\b(1[0-2]|[1-9])\s?([0-5]\d) (am|pm)\b/g, '$1:$2 $3')
  t = t.replace(re(`\\bhalf past (\\d{1,2}|${NUMBER_WORD})\\b`), (_, h: string) => `at ${words(h)}:30`)
  t = t.replace(re(`\\bquarter past (\\d{1,2}|${NUMBER_WORD})\\b`), (_, h: string) => `at ${words(h)}:15`)
  t = t.replace(re(`\\bquarter to (\\d{1,2}|${NUMBER_WORD})\\b`), (_, h: string) => `at ${((words(h) + 10) % 12) + 1}:45`)
  t = t.replace(re(`\\b(?:at\\s+)?(\\d{1,2}|${NUMBER_WORD})\\s*o['’]?\\s?clock\\b`), (_, h: string) => `at ${words(h)}`)
  t = t.replace(re(`\\bat (${NUMBER_WORD})(?:[ -](${NUMBER_WORD}(?:[ -]${NUMBER_WORD})?))?\\b`), (all, h: string, m: string | undefined) => {
    const hour = words(h)
    const minute = m ? words(m.replace('-', ' ')) : 0
    return hour >= 1 && hour <= 12 && minute < 60 ? `at ${hour}${m ? `:${String(minute).padStart(2, '0')}` : ''}` : all
  })
  t = t.replace(/\bat at\b/gi, 'at')

  // Parts of the day
  t = t.replace(/\bevery (morning|afternoon|evening|night)\b(\s+(?:at\s+)?(\d{1,2}(?::\d{2})?)(?!\s*[ap]m|[:\d]))?/gi, (_, part: string, _at, time?: string) =>
    `every day ${time ? withPart(time, part.toLowerCase()) : PART_HOURS[part.toLowerCase()]}`)
  t = t.replace(re(`\\b${TIME}\\s+(?:in the|at)\\s+(morning|afternoon|evening|night)\\b`), (_, time: string, part: string) => withPart(time, part.toLowerCase()))
  t = t.replace(re(`\\b(?:at\\s+)?${TIME}\\s+tonight\\b`), (_, time: string) => `today ${withPart(time, 'night')}`)
  t = t.replace(re(`\\btonight\\s+(?:at\\s+|by\\s+)?${TIME}(?!\\s*[ap]m|[:\\d])\\b`), (_, time: string) => `today ${withPart(time, 'night')}`)
  t = t.replace(re(`\\b(?:in the\\s+|this\\s+)?(morning|afternoon|evening|night)\\s+(?:at\\s+|by\\s+)${TIME}(?!\\s*[ap]m|[:\\d])\\b`), (_, part: string, time: string) =>
    withPart(time, part.toLowerCase()))
  t = t.replace(re(`\\b(${DAY})\\s+${TIME}\\s+(?:in the\\s+)?(morning|afternoon|evening|night)\\b`), (_, day: string, time: string, part: string) => `${day} ${withPart(time, part.toLowerCase())}`)
  t = t.replace(re(`\\b(${DAY})\\s+(?:in the\\s+)?(morning|afternoon|evening|night)(?:\\s+(?=\\d))?`), (all, day: string, part: string, at: number, whole: string) =>
    /^\s*(?:at\s+)?\d/.test(whole.slice(at + all.length)) ? `${day} ` : `${day} ${PART_HOURS[part.toLowerCase()]}`)
  t = t.replace(/\b(?:by\s+|at\s+)?(?:the\s+)?end of (?:the\s+)?day\b|\b(?:by\s+)?eod\b/gi, '6 pm')
  t = t.replace(/\b(?:at\s+)?midnight\b/gi, '11:59 pm').replace(/\b(?:at\s+)?(?:noon|midday)\b/gi, '12 pm')

  // Days
  // Several days named together repeat: "on Monday, Wednesday and Friday"
  const WEEKDAY = '(?:mon|tues|wednes|thurs|fri|satur|sun)days?'
  t = t.replace(re(`\\b(?:every\\s+|on\\s+)?(${WEEKDAY}(?:(?:\\s*,\\s*|\\s+)(?:and\\s+)?${WEEKDAY})+)\\b`), (_, days: string) =>
    `every ${(days.match(re(WEEKDAY)) ?? []).map((d) => d.replace(/s$/i, '')).join(', ')}`)
  t = t.replace(re(`\\bevery (${WEEKDAY})\\b`), (_, day: string) => `every ${day.replace(/s$/i, '')}`)
  t = t.replace(re(`\\b(?:on\\s+)?(?:the\\s+)?(?:(\\d{1,2})(?:st|nd|rd|th)|${ORDINAL})\\s+(?:day\\s+)?of\\s+(?:every|each)\\s+month\\b`), (_, digits: string | undefined, o: string | undefined) =>
    `every ${digits ?? ordinalValue(o!)}th`)
  t = t.replace(/\b(?:the\s+)?day after (?:tomorrow|tmrw)\b/gi, 'in 2 days')
  t = t.replace(/\b(?:this\s+|the\s+)?coming (?=(?:mon|tues|wednes|thurs|fri|satur|sun)day)/gi, 'on ')
  t = t.replace(/\b(?:on\s+|over\s+)?(?:this|the) weekend\b/gi, 'on saturday')
  t = t.replace(/\b(?:by\s+|at\s+)?(?:the\s+)?end of (?:the|this) week\b/gi, 'on friday')
  t = t.replace(/\b(?:by\s+|at\s+|on\s+)?(?:the\s+)?(?:end|last day) of (?:the|this) month\b|\bmonth[ -]end\b/gi, dayMonth(new Date(now.getFullYear(), now.getMonth() + 1, 0)))
  t = t.replace(/\b(?:by\s+|at\s+)?(?:the\s+)?(?:start|beginning) of (?:the\s+)?next month\b|\bnext month\b/gi, dayMonth(new Date(now.getFullYear(), now.getMonth() + 1, 1)))
  t = t.replace(/\bin half an hour\b/gi, 'in 30 minutes').replace(/\bin an hour and a half\b/gi, 'in 90 minutes')
  t = t.replace(re(`\\b(?:in|after|within)\\s+${NUM}\\s+(minutes?|mins?|hours?|hrs?|days?|weeks?)(?:['’]s? time)?\\b`), (_, n: string, unit: string) => `in ${count(n)} ${unit}`)
  t = t.replace(re(`\\b${NUM}\\s+(minutes?|hours?|days?|weeks?)\\s+from\\s+(?:now|today)\\b`), (_, n: string, unit: string) => `in ${count(n)} ${unit}`)
  t = t.replace(re(`\\b(?:in|after)\\s+${NUM}\\s+months?\\b`), (_, n: string) => {
    const month = new Date(now.getFullYear(), now.getMonth() + count(n), 1)
    const last = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
    return dayMonth(new Date(month.getFullYear(), month.getMonth(), Math.min(now.getDate(), last)))
  })
  t = t.replace(re(`\\b(?:the\\s+)?${ORDINAL}\\s+(?:of\\s+)?(?=${MONTH}\\b)`), (_, o: string) => `${ordinalValue(o)} `)
  t = t.replace(re(`\\b(${MONTH})\\s+(?:the\\s+)?${ORDINAL}\\b`), (_, month: string, o: string) => `${month} ${ordinalValue(o)}`)
  t = t.replace(re(`\\bthe (\\d{1,2})(?:st|nd|rd|th)\\s+(?:of\\s+)?(?=${MONTH}\\b)`), '$1 ')
  t = t.replace(re(`\\bevery month on (?:the\\s+)?${ORDINAL}\\b`), (_, o: string) => `every ${ordinalValue(o)}th`)
  t = t.replace(re(`\\bevery month on (?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\b`), 'every $1th')
  t = t.replace(re(`\\bon the (?:(\\d{1,2})(?:st|nd|rd|th)|${ORDINAL})\\b(?! of)`), (all, digits: string | undefined, o: string | undefined, at: number, whole: string) => {
    // "every month … on the 5th" belongs to the repeat
    if (/\b(?:monthly|every (?:\w+ )?months?)\b/i.test(whole)) return digits ? all : `on the ${ordinalValue(o!)}th`
    const day = digits ? Number(digits) : ordinalValue(o!)
    let month = new Date(now.getFullYear(), now.getMonth(), 1)
    const fits = (m: Date) => new Date(m.getFullYear(), m.getMonth(), day).getMonth() === m.getMonth()
    if (day < now.getDate() || !fits(month)) month = new Date(now.getFullYear(), now.getMonth() + 1, 1)
    return fits(month) ? dayMonth(new Date(month.getFullYear(), month.getMonth(), day)) : all
  })
  t = t.replace(re(`\\bevery ${ORDINAL}(?=\\s|$)(?!\\s+(?:day|week|month|year))`), (_, o: string) => `every ${ordinalValue(o)}th`)
  t = t.replace(re(`\\bevery (${NUMBER_WORD}) (?=days|weeks|months|years)`), (_, n: string) => `every ${words(n)} `)
  // "tomorrow 9", "Friday 9:30": a number straight after the day is a time
  t = t.replace(re(`\\b(${DAY})\\s+(\\d{1,2})(?!\\s*[ap]m|[:.\\d]|\\s*(?:st|nd|rd|th|${MONTH})\\b)\\b`), '$1 at $2')
  return t.replace(/\s+/g, ' ').trim()
}
