import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useLists } from '../context/ListsContext'
import { useTasks } from '../context/TasksContext'
import { joinList } from '../tasks/taskService'
import styles from './Page.module.css'
import l from './Lists.module.css'

/** Opened from an invite link: joins the list, then shows it. */
export default function Join() {
  const { token = '' } = useParams()
  const navigate = useNavigate()
  const { isGuest, isAuthChecked, handleLogin } = useAuth()
  const { reload } = useLists()
  const { changed } = useTasks()
  const [error, setError] = useState<string | null>(null)
  const tried = useRef(false)

  useEffect(() => {
    if (!isAuthChecked || isGuest || tried.current) return
    tried.current = true
    joinList(token)
      .then(async (list) => {
        await reload()
        changed()
        navigate(`/lists/${list.id}`, { replace: true })
      })
      .catch((err: Error) => setError(err.message || 'This invite link does not work'))
  }, [isAuthChecked, isGuest, token, reload, changed, navigate])

  if (!isAuthChecked) return <main className={styles.main} />

  if (isGuest) {
    return (
      <main className={styles.main}>
        <h1 className={styles.heading}>You are invited to a shared list</h1>
        <p className={styles.sub}>Sign in to join it. You come back here afterwards</p>
        <div>
          <button className={styles.cta} onClick={handleLogin}>
            Sign in to join
          </button>
        </div>
      </main>
    )
  }

  return (
    <main className={styles.main}>
      <h1 className={styles.heading}>{error ? 'This link does not work' : 'Joining the list'}</h1>
      {error && (
        <>
          <p className={styles.sub}>{error}. Ask the list's owner for a new link</p>
          <Link to="/lists" className={l.back}>
            Your shared lists
          </Link>
        </>
      )}
    </main>
  )
}
