import { Bell, CalendarClock, ListTodo } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTasks } from '../context/TasksContext'
import TaskForm from '../components/TaskForm'
import TaskList from '../components/TaskList'
import { createTask } from '../tasks/taskService'
import styles from './Page.module.css'

const facts = [
  { icon: ListTodo, title: 'One list', text: 'Everything you need to do, next due first' },
  { icon: CalendarClock, title: 'Due dates', text: 'Overdue tasks stand out so nothing slips' },
  { icon: Bell, title: 'Reminders', text: 'A nudge at the time you choose' },
]

export default function Tasks() {
  const { isGuest, isAuthChecked, handleLogin } = useAuth()
  const { changed } = useTasks()

  if (!isAuthChecked) return <main className={styles.main} />

  if (isGuest) {
    return (
      <main className={styles.main}>
        <section className={styles.hero}>
          <h1>Your tasks, with a reminder when they matter</h1>
          <p>Write down what needs doing, give it a time, and get a nudge when it comes round.</p>
          <button className={styles.cta} onClick={handleLogin}>
            Sign in to see your tasks
          </button>
        </section>
        <section className={styles.facts}>
          {facts.map((f) => (
            <div key={f.title} className={styles.fact}>
              <f.icon size={18} strokeWidth={1.5} />
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </div>
          ))}
        </section>
      </main>
    )
  }

  return (
    <main className={styles.main}>
      <div className={styles.card}>
        <TaskForm
          compact
          submitLabel="Add task"
          onSubmit={async (input) => {
            await createTask(input)
            changed()
          }}
        />
      </div>
      <TaskList status="OPEN" empty="Nothing to do. Add a task above" />
    </main>
  )
}
