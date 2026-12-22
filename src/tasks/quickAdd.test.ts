import { describe, expect, it } from 'vitest'
import { parseQuickAdd } from './quickAdd'

/** Tuesday 22 December 2026, 14:00 local */
const NOW = new Date(2026, 11, 22, 14, 0)
const local = (d: Date | null) =>
  d &&
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
const parse = (text: string) => parseQuickAdd(text, NOW)

describe('parseQuickAdd', () => {
  it('reads the example from the feature list', () => {
    const p = parse('Pay rent every 1st 9am #home !high')
    expect(p.title).toBe('Pay rent')
    expect(p.category).toBe('home')
    expect(p.priority).toBe('HIGH')
    expect(p.repeat).toEqual({ unit: 'MONTH', every: 1, monthDay: 1 })
    expect(local(p.dueAt)).toBe('2027-01-01 09:00')
  })

  it('leaves plain text alone', () => {
    const p = parse('Read chapter 2 of the book')
    expect(p).toMatchObject({ title: 'Read chapter 2 of the book', dueAt: null, category: null, priority: null, repeat: null })
  })

  it('reads days', () => {
    expect(local(parse('Call mum today').dueAt)).toBe('2026-12-22 09:00')
    expect(local(parse('Call mum tomorrow 6pm').dueAt)).toBe('2026-12-23 18:00')
    expect(local(parse('Take out bins tonight').dueAt)).toBe('2026-12-22 20:00')
    expect(local(parse('Gym on friday at 7:30').dueAt)).toBe('2026-12-25 07:30')
    expect(local(parse('Gym next mon').dueAt)).toBe('2026-12-28 09:00')
    expect(parse('Gym next mon').title).toBe('Gym')
    expect(local(parse('Dentist 5 jan 3pm').dueAt)).toBe('2027-01-05 15:00')
    expect(local(parse('Dentist jan 5th').dueAt)).toBe('2027-01-05 09:00')
    expect(local(parse('Renew licence 3/2').dueAt)).toBe('2027-02-03 09:00')
    expect(local(parse('Party 24 dec at 21:00').dueAt)).toBe('2026-12-24 21:00')
  })

  it('moves a time already past today to tomorrow', () => {
    expect(local(parse('Stretch at 10am').dueAt)).toBe('2026-12-23 10:00')
    expect(local(parse('Stretch at 4pm').dueAt)).toBe('2026-12-22 16:00')
    // Without am or pm, a small hour means the afternoon
    expect(local(parse('Call back at 5').dueAt)).toBe('2026-12-22 17:00')
  })

  it('reads in so many minutes, hours or days', () => {
    expect(local(parse('Check oven in 20 minutes').dueAt)).toBe('2026-12-22 14:20')
    expect(local(parse('Check oven in an hour').dueAt)).toBe('2026-12-22 15:00')
    expect(local(parse('Follow up in 3 days').dueAt)).toBe('2026-12-25 09:00')
  })

  it('reads repeats and starts them at the first date to come', () => {
    expect(parse('Medicine every day 8pm')).toMatchObject({ title: 'Medicine', repeat: { unit: 'DAY', every: 1 } })
    expect(local(parse('Medicine every day 8pm').dueAt)).toBe('2026-12-22 20:00')
    expect(local(parse('Medicine daily 9am').dueAt)).toBe('2026-12-23 09:00')
    const weekdays = parse('Standup every weekday 10am')
    expect(weekdays.repeat).toEqual({ unit: 'WEEK', every: 1, weekdays: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'] })
    expect(local(weekdays.dueAt)).toBe('2026-12-23 10:00')
    const twoDays = parse('Swim every mon and thu')
    expect(twoDays.repeat).toEqual({ unit: 'WEEK', every: 1, weekdays: ['MONDAY', 'THURSDAY'] })
    expect(local(twoDays.dueAt)).toBe('2026-12-24 09:00')
    // 9:00 today has passed, so it starts tomorrow, the 23rd, and keeps that day
    expect(parse('Water heater check every 3 months').repeat).toEqual({ unit: 'MONTH', every: 3, monthDay: 23 })
    expect(parse('Clean filter every other week').repeat).toEqual({ unit: 'WEEK', every: 2 })
    expect(parse('Insurance yearly').repeat).toEqual({ unit: 'YEAR', every: 1 })
    expect(parse('Insurance yearly').title).toBe('Insurance')
  })

  it('reads priority and category, and lists what it found', () => {
    const p = parse('Book flights #Travel-2027 !1 tomorrow')
    expect(p.category).toBe('Travel-2027')
    expect(p.priority).toBe('HIGH')
    expect(p.chips.map((c) => c.kind)).toEqual(['when', 'category', 'priority'])
    expect(parse('Tidy up !low').priority).toBe('LOW')
  })

  it('does not mistake words for days or times', () => {
    expect(parse('Sat exam results').dueAt).toBeNull()
    expect(parse('Buy money belt').dueAt).toBeNull()
    expect(parse('Plan the evening walk route').dueAt).toBeNull()
    expect(parse('Buy 3 apples').dueAt).toBeNull()
  })
})
