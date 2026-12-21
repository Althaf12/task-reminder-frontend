import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { listTasks } from '../tasks/taskService'
import { MAIN_SITE_URL } from '../auth/config'
import styles from './Page.module.css'
import p from './Profile.module.css'

export default function Profile() {
  const { session, handleLogout } = useAuth()
  const [counts, setCounts] = useState<{ open: number; done: number } | null>(null)

  useEffect(() => {
    listTasks()
      .then((all) => setCounts({ open: all.filter((t) => t.status === 'OPEN').length, done: all.filter((t) => t.status === 'DONE').length }))
      .catch(() => setCounts(null))
  }, [])

  return (
    <main className={styles.main}>
      <h1 className={styles.heading}>{session?.username || 'Profile'}</h1>
      <div className={styles.card}>
        <dl className={p.grid}>
          <div>
            <dt>Email</dt>
            <dd>{session?.email || '—'}</dd>
          </div>
          <div>
            <dt>Open tasks</dt>
            <dd>{counts ? counts.open : '…'}</dd>
          </div>
          <div>
            <dt>Done</dt>
            <dd>{counts ? counts.done : '…'}</dd>
          </div>
        </dl>
      </div>
      <div className={p.actions}>
        <a className={p.link} href={MAIN_SITE_URL}>
          All Eternivity apps
        </a>
        <button className={p.logout} onClick={handleLogout}>
          Sign out
        </button>
      </div>
    </main>
  )
}
