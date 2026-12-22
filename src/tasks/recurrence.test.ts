import { describe, expect, it } from 'vitest'
import { describeRepeat, nextOccurrence, occurrencesBetween, ordinal, type Repeat } from './recurrence'

/** Local time, like the backend's tests in the user's zone */
const at = (y: number, m: number, d: number, h = 9, min = 0) => new Date(y, m - 1, d, h, min)
const local = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`

describe('nextOccurrence, the same cases as RecurrenceTest.java', () => {
  it('moves daily by the interval and keeps the time', () => {
    expect(local(nextOccurrence({ unit: 'DAY', every: 2 }, at(2026, 12, 22), at(2026, 12, 22, 10)))).toBe('2026-12-24T09:00')
  })
  it('skips occurrences missed by a late completion', () => {
    expect(local(nextOccurrence({ unit: 'DAY', every: 1 }, at(2026, 12, 20), at(2026, 12, 22, 12)))).toBe('2026-12-23T09:00')
  })
  it('skips the weekend for weekdays', () => {
    const weekdays: Repeat = { unit: 'WEEK', every: 1, weekdays: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'] }
    expect(local(nextOccurrence(weekdays, at(2026, 12, 25, 8), at(2026, 12, 25, 8, 30)))).toBe('2026-12-28T08:00')
  })
  it('keeps every other week on two days in step', () => {
    const rule: Repeat = { unit: 'WEEK', every: 2, weekdays: ['MONDAY', 'THURSDAY'] }
    const thu = nextOccurrence(rule, at(2026, 12, 21, 18), at(2026, 12, 21, 18))
    expect(local(thu)).toBe('2026-12-24T18:00')
    expect(local(nextOccurrence(rule, thu, thu))).toBe('2027-01-04T18:00')
  })
  it('uses the last day of short months and returns to the 31st', () => {
    const rule: Repeat = { unit: 'MONTH', every: 1, monthDay: 31 }
    const feb = nextOccurrence(rule, at(2027, 1, 31), at(2027, 1, 31))
    expect(local(feb)).toBe('2027-02-28T09:00')
    expect(local(nextOccurrence(rule, feb, feb))).toBe('2027-03-31T09:00')
  })
  it('repeats every three months and every year', () => {
    expect(local(nextOccurrence({ unit: 'MONTH', every: 3, monthDay: 1 }, at(2027, 1, 1, 10), at(2027, 1, 1, 10)))).toBe('2027-04-01T10:00')
    expect(local(nextOccurrence({ unit: 'YEAR', every: 1 }, at(2026, 12, 25, 7), at(2026, 12, 25, 7)))).toBe('2027-12-25T07:00')
  })
})

describe('occurrencesBetween', () => {
  it('lists the due date and the ones after it in the range', () => {
    const list = occurrencesBetween({ unit: 'WEEK', every: 1 }, at(2026, 12, 1), at(2026, 12, 7), at(2027, 1, 1))
    expect(list.map(local)).toEqual(['2026-12-08T09:00', '2026-12-15T09:00', '2026-12-22T09:00', '2026-12-29T09:00'])
  })
})

describe('describeRepeat', () => {
  it('says the rule in words', () => {
    expect(describeRepeat({ unit: 'DAY', every: 1 })).toBe('Every day')
    expect(describeRepeat({ unit: 'WEEK', every: 1, weekdays: ['FRIDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY'] })).toBe('Every weekday')
    expect(describeRepeat({ unit: 'WEEK', every: 2, weekdays: ['THURSDAY', 'MONDAY'] })).toBe('Every other week on Mon, Thu')
    expect(describeRepeat({ unit: 'MONTH', every: 3, monthDay: 1 })).toBe('Every 3 months on the 1st')
    expect(describeRepeat({ unit: 'MONTH', every: 1, monthDay: 22 })).toBe('Every month on the 22nd')
    expect(describeRepeat({ unit: 'YEAR', every: 1 })).toBe('Every year')
  })
  it('writes ordinals', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 31].map(ordinal)).toEqual(
      ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '31st'])
  })
})
