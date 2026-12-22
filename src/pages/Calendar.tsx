import { useCallback, useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Repeat } from 'lucide-react'
import { useTasks } from '../context/TasksContext'
import Dialog from '../components/Dialog'
import TaskForm from '../components/TaskForm'
import { listTasks, updateTask } from '../tasks/taskService'
import { occurrencesBetween } from '../tasks/recurrence'
import type { Task } from '../tasks/types'
import styles from './Page.module.css'
import c from './Calendar.module.css'

type View = 'month' | 'agenda'

/** A task on a day: the task itself, or a later occurrence of a repeating one (not a task yet). */
interface Entry {
  task: Task
  at: Date
  upcoming: boolean
}

const AGENDA_DAYS = 14
const WEEK_HEAD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const plusDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const sameDay = (a: Date, b: Date) => dayKey(a) === dayKey(b)
const timeOf = (d: Date) => d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })

/** Entries per day in [from, to), earliest first within a day. */
function entriesBetween(tasks: Task[], from: Date, to: Date): Map<string, Entry[]> {
  const byDay = new Map<string, Entry[]>()
  const add = (e: Entry) => byDay.set(dayKey(e.at), [...(byDay.get(dayKey(e.at)) ?? []), e])
  for (const t of tasks) {
    if (!t.dueAt) continue
    const due = new Date(t.dueAt)
    if (t.repeat) {
      occurrencesBetween(t.repeat, due, from, to).forEach((at) => add({ task: t, at, upcoming: at.getTime() !== due.getTime() }))
    } else if (due >= from && due < to) {
      add({ task: t, at: due, upcoming: false })
    }
  }
  byDay.forEach((list) => list.sort((a, b) => a.at.getTime() - b.at.getTime()))
  return byDay
}

/** The month as a grid of whole weeks, Monday first. */
function monthGrid(month: Date): Date[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const start = plusDays(first, -((first.getDay() + 6) % 7))
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0)
  const end = plusDays(last, 6 - ((last.getDay() + 6) % 7))
  const days: Date[] = []
  for (let d = start; d <= end; d = plusDays(d, 1)) days.push(d)
  return days
}

/** "Today", "Tomorrow", the weekday, or the weekday and month once the days run into the next month */
function dayLabel(d: Date, today: Date): string {
  if (sameDay(d, today)) return 'Today'
  if (sameDay(d, plusDays(today, 1))) return 'Tomorrow'
  const weekday = d.toLocaleDateString(undefined, { weekday: 'long' })
  return d.getMonth() === today.getMonth() ? weekday : `${weekday}, ${d.toLocaleDateString(undefined, { month: 'short' })}`
}

/**
 * The month, or the next two weeks, with each dated open task on its day. A repeating task also shows its
 * later occurrences, outlined, since they become tasks only when the one before is done.
 */
export default function CalendarPage() {
  const { version, changed } = useTasks()
  const [tasks, setTasks] = useState<Task[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [view, setView] = useState<View>('month')
  const [today] = useState(() => startOfDay(new Date()))
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1))
  const [selected, setSelected] = useState(today)
  const [editing, setEditing] = useState<Task | null>(null)

  const load = useCallback(async () => {
    try {
      setTasks(await listTasks('OPEN'))
      setError(null)
    } catch (err) {
      setError((err as Error).message || 'Could not load your tasks')
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the tasks
    void load()
  }, [load, version])

  const grid = useMemo(() => monthGrid(month), [month])
  const byDay = useMemo(() => {
    if (!tasks) return new Map<string, Entry[]>()
    const from = view === 'month' ? grid[0] : today
    const to = view === 'month' ? plusDays(grid[grid.length - 1], 1) : plusDays(today, AGENDA_DAYS)
    return entriesBetween(tasks, from, to)
  }, [tasks, grid, view, today])
  const overdue = useMemo(() => (tasks ?? []).filter((t) => t.dueAt && new Date(t.dueAt) < today).length, [tasks, today])

  const move = (n: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1))
  const goToday = () => {
    setMonth(new Date(today.getFullYear(), today.getMonth(), 1))
    setSelected(today)
  }

  const entryRow = (e: Entry) => (
    <li key={`${e.task.id}-${e.at.getTime()}`}>
      <button
        type="button"
        className={`${c.entry} ${e.upcoming ? c.upcoming : ''}`}
        onClick={() => !e.upcoming && setEditing(e.task)}
        disabled={e.upcoming}
        title={e.upcoming ? 'A later repeat of this task' : 'Edit'}
      >
        <span className={c.time}>{timeOf(e.at)}</span>
        <span className={c.entryTitle}>
          {e.task.priority === 'HIGH' && <span className={c.high} aria-label="High priority" />}
          {e.task.title}
        </span>
        {e.task.repeat && <Repeat size={14} strokeWidth={1.5} className={c.repeat} aria-label="Repeats" />}
      </button>
    </li>
  )

  const selectedEntries = byDay.get(dayKey(selected)) ?? []

  return (
    <main className={`${styles.main} ${c.wide}`}>
      <header className={c.head}>
        <h1 className={styles.heading}>
          {view === 'month' ? month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : 'Next two weeks'}
        </h1>
        <div className={c.tools}>
          <div className={c.switch} role="radiogroup" aria-label="View">
            <button role="radio" aria-checked={view === 'month'} onClick={() => setView('month')}>
              Month
            </button>
            <button role="radio" aria-checked={view === 'agenda'} onClick={() => setView('agenda')}>
              Agenda
            </button>
          </div>
          {view === 'month' && (
            <>
              <button className={c.iconBtn} onClick={() => move(-1)} aria-label="Previous month">
                <ChevronLeft size={18} strokeWidth={1.5} />
              </button>
              <button className={c.todayBtn} onClick={goToday}>
                Today
              </button>
              <button className={c.iconBtn} onClick={() => move(1)} aria-label="Next month">
                <ChevronRight size={18} strokeWidth={1.5} />
              </button>
            </>
          )}
        </div>
      </header>
      {error && <p className={c.error}>{error}</p>}
      {overdue > 0 && (
        <p className={c.note}>
          {overdue === 1 ? '1 overdue task stays on its old date' : `${overdue} overdue tasks stay on their old dates`}.
          Tasks without a date are not shown
        </p>
      )}

      {view === 'month' && (
        <>
          <div className={c.grid}>
            {WEEK_HEAD.map((d) => (
              <div key={d} className={c.weekday} aria-hidden="true">
                {d}
              </div>
            ))}
            {grid.map((d) => {
              const entries = byDay.get(dayKey(d)) ?? []
              const outside = d.getMonth() !== month.getMonth()
              return (
                <button
                  key={dayKey(d)}
                  className={`${c.cell} ${outside ? c.outside : ''} ${sameDay(d, today) ? c.today : ''} ${sameDay(d, selected) ? c.selected : ''}`}
                  onClick={() => setSelected(d)}
                  aria-label={`${d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}, ${entries.length} task${entries.length === 1 ? '' : 's'}`}
                  aria-pressed={sameDay(d, selected)}
                >
                  <span className={c.num}>{d.getDate()}</span>
                  <span className={c.pills}>
                    {entries.slice(0, 3).map((e) => (
                      <span key={`${e.task.id}-${e.at.getTime()}`} className={`${c.pill} ${e.upcoming ? c.upcoming : ''}`}>
                        {e.task.title}
                      </span>
                    ))}
                    {entries.length > 3 && <span className={c.more}>+{entries.length - 3}</span>}
                  </span>
                  {entries.length > 0 && (
                    <span className={c.dots} aria-hidden="true">
                      {entries.slice(0, 4).map((e) => (
                        <i key={`${e.task.id}-${e.at.getTime()}`} />
                      ))}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
          <section className={styles.card} aria-label="Selected day">
            <h2 className={c.dayTitle}>{selected.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
            {selectedEntries.length === 0 ? (
              <p className={c.empty}>Nothing due this day</p>
            ) : (
              <ul className={c.entries}>{selectedEntries.map(entryRow)}</ul>
            )}
          </section>
        </>
      )}

      {view === 'agenda' && (
        <div className={c.agenda}>
          {Array.from({ length: AGENDA_DAYS }, (_, i) => plusDays(today, i)).map((d) => {
            const entries = byDay.get(dayKey(d)) ?? []
            return (
              <section key={dayKey(d)} className={`${c.agendaDay} ${entries.length === 0 ? c.quiet : ''}`}>
                <h2 className={c.agendaHead}>
                  <span className={c.agendaNum}>{d.getDate()}</span>
                  <span>{dayLabel(d, today)}</span>
                </h2>
                {entries.length === 0 ? <p className={c.empty}>Free</p> : <ul className={c.entries}>{entries.map(entryRow)}</ul>}
              </section>
            )
          })}
        </div>
      )}

      {editing && (
        <Dialog title="Edit task" onClose={() => setEditing(null)}>
          <TaskForm
            task={editing}
            submitLabel="Save"
            onCancel={() => setEditing(null)}
            onSubmit={async (input) => {
              await updateTask(editing.id, input)
              setEditing(null)
              changed()
            }}
          />
        </Dialog>
      )}
    </main>
  )
}
