import { describe, expect, it } from 'vitest'
import { closest, numbersToDigits } from './spokenText'
import { speechLanguage } from './speech'
import { amendTask, parseSpokenTasks } from './spokenTask'

/** Tuesday 22 December 2026, 14:00 local */
const now = new Date(2026, 11, 22, 14, 0)
const context = { now, categories: ['Eternivity', 'Home', 'Health'], lists: [{ id: 'L1', name: 'Household' }] }
const pad = (n: number) => String(n).padStart(2, '0')
const at = (d: Date | null) => d && `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
const all = (said: string) => parseSpokenTasks(said, context)
const one = (said: string) => {
  const found = all(said)
  expect(found).toHaveLength(1)
  return { ...found[0], due: at(found[0].dueAt) }
}

describe('parseSpokenTasks', () => {
  it('reads the sentence the feature was asked for with', () => {
    expect(one('Add a task called improve the website under the category eternity and the due date as Friday 9 p.m.')).toMatchObject({
      title: 'Improve the website',
      category: 'Eternivity',
      due: '2026-12-25 21:00',
      notes: '',
    })
    expect(one('add a task called improve the website Friday at nine pm under eternity')).toMatchObject({
      title: 'Improve the website',
      category: 'Eternivity',
      due: '2026-12-25 21:00',
    })
  })

  it('takes details in any order, with or without punctuation', () => {
    expect(one('Add a task called call the dentist, category health, due date tomorrow 10 a.m., priority low.')).toMatchObject({
      title: 'Call the dentist', category: 'Health', due: '2026-12-23 10:00', priority: 'LOW',
    })
    expect(one('create a high priority task to submit the tax return by the end of the month')).toMatchObject({
      title: 'Submit the tax return', due: '2026-12-31 09:00', priority: 'HIGH',
    })
    expect(one('um please add a task to clean the car this weekend it\'s urgent')).toMatchObject({
      title: 'Clean the car', due: '2026-12-26 09:00', priority: 'HIGH',
    })
    expect(one('add a task called renew insurance under home category due on 15th January with a note that the old policy is in the drawer')).toMatchObject({
      title: 'Renew insurance', category: 'Home', due: '2027-01-15 09:00', notes: 'The old policy is in the drawer',
    })
  })

  it('keeps a category that is new', () => {
    expect(one('add a task called website redesign the category is work due 3rd January at 4 pm')).toMatchObject({ title: 'Website redesign', category: 'Work', due: '2027-01-03 16:00' })
  })

  it('reads the ways people say a time', () => {
    expect(one('meeting with Ravi day after tomorrow at half past three').due).toBe('2026-12-24 15:30')
    expect(one('doctor appointment next Tuesday at quarter to eleven').due).toBe('2026-12-29 10:45')
    expect(one('call the plumber in half an hour').due).toBe('2026-12-22 14:30')
    expect(one('call the plumber in two hours').due).toBe('2026-12-22 16:00')
    expect(one('buy vegetables tomorrow evening').due).toBe('2026-12-23 18:00')
    expect(one('buy vegetables tomorrow evening at 7').due).toBe('2026-12-23 19:00')
    expect(one('take out the bins tonight at 9').due).toBe('2026-12-22 21:00')
    expect(one('gift for Sara on twenty fifth December at seven thirty pm').due).toBe('2026-12-25 19:30')
    expect(one('pay the bill on the 5th at 10 am').due).toBe('2027-01-05 10:00')
    expect(one('buy milk today').due).toBe('2026-12-22 20:00')
    expect(one('wish Ayesha at midnight').due).toBe('2026-12-22 23:59')
  })

  it('reads repeats', () => {
    expect(one('pay rent on the 1st of every month')).toMatchObject({ title: 'Pay rent', repeat: { unit: 'MONTH', every: 1, monthDay: 1 }, due: '2027-01-01 09:00' })
    expect(one('take medicine every night at 9')).toMatchObject({ title: 'Take medicine', repeat: { unit: 'DAY', every: 1 }, due: '2026-12-22 21:00' })
    expect(one('gym on Monday Wednesday and Friday at 6 am')).toMatchObject({
      title: 'Gym', repeat: { unit: 'WEEK', every: 1, weekdays: ['MONDAY', 'WEDNESDAY', 'FRIDAY'] }, due: '2026-12-23 06:00',
    })
  })

  it('sets reminders', () => {
    const call = one('remind me to call mom tomorrow at 5')
    expect(call).toMatchObject({ title: 'Call mom', due: '2026-12-23 17:00' })
    expect(call.reminders.map(at)).toEqual(['2026-12-23 17:00'])
    expect(one('Remind me tomorrow at 5 to call mom')).toMatchObject({ title: 'Call mom', due: '2026-12-23 17:00' })
    const plants = one('add a task water the plants on the household list due tonight at 9 remind me 30 minutes before')
    expect(plants).toMatchObject({ title: 'Water the plants', listId: 'L1' })
    expect(plants.reminders.map(at)).toEqual(['2026-12-22 20:30'])
  })

  it('reads several tasks in one go', () => {
    const found = all('Add a task to book train tickets and add another task to call the bank tomorrow at 11 am')
    expect(found.map((t) => [t.title, at(t.dueAt)])).toEqual([['Book train tickets', null], ['Call the bank', '2026-12-23 11:00']])
  })

  it('does not mistake ordinary words for details', () => {
    expect(one('pay due bills')).toMatchObject({ title: 'Pay due bills', dueAt: null })
    expect(one('send notes to Priya by Friday')).toMatchObject({ title: 'Send notes to Priya', notes: '' })
    expect(one('go to Hyderabad by train on Saturday morning')).toMatchObject({ title: 'Go to Hyderabad by train', due: '2026-12-26 09:00' })
    expect(one('add a task prepare Monday report due Thursday 6 pm')).toMatchObject({ title: 'Prepare Monday report', due: '2026-12-24 18:00' })
    expect(one('read chapter 2 of the book')).toMatchObject({ title: 'Read chapter 2 of the book', dueAt: null })
  })

  it('puts words it cannot place in the notes', () => {
    expect(one('add a task called fix the tap due Friday 6 pm at the old house')).toMatchObject({ title: 'Fix the tap', due: '2026-12-25 18:00', notes: 'The old house' })
  })
})

describe('amendTask', () => {
  const task = one('call mum tomorrow at 6 pm')

  it('changes what was said and keeps the rest', () => {
    expect(at(amendTask(task, 'make it Friday', context)!.dueAt)).toBe('2026-12-25 18:00')
    expect(at(amendTask(task, 'change it to 7 pm', context)!.dueAt)).toBe('2026-12-23 19:00')
    expect(amendTask(task, 'high priority, category home', context)).toMatchObject({ title: 'Call mum', priority: 'HIGH', category: 'Home' })
    expect(amendTask(task, 'change the title to call grandma', context)!.title).toBe('Call grandma')
  })

  it('leaves a new task to be added', () => {
    expect(amendTask(task, 'buy milk on Friday', context)).toBeNull()
    expect(amendTask(task, 'add another task to buy milk', context)).toBeNull()
  })

  it('takes the title when it was missing', () => {
    const [untitled] = all('due Friday 6 pm high priority')
    expect(untitled.title).toBe('')
    expect(amendTask(untitled, 'submit the report', context)).toMatchObject({ title: 'Submit the report', priority: 'HIGH' })
  })
})

describe('shared helpers', () => {
  it('reads numbers in words', () => {
    expect(numbersToDigits('two hundred and fifty rupees')).toBe('250 rupees')
    expect(numbersToDigits('one fifty for tea')).toBe('150 for tea')
    expect(numbersToDigits('1.5 lakh')).toBe('150000')
    expect(numbersToDigits('one lakh 20 thousand five hundred')).toBe('120500')
    expect(numbersToDigits('one coffee, twenty')).toBe('one coffee, 20')
  })

  it('finds a name heard slightly wrong, and no other', () => {
    expect(closest('eternity', ['Home', 'Eternivity'])).toBe('Eternivity')
    expect(closest('office', ['Home', 'Eternivity'])).toBeNull()
  })

  it('listens for Indian English in India', () => {
    expect(speechLanguage('en-US', 'Asia/Kolkata')).toBe('en-IN')
    expect(speechLanguage('en-GB', 'Europe/London')).toBe('en-GB')
    expect(speechLanguage('fr-FR', 'Europe/Paris')).toBe('en-US')
  })
})
