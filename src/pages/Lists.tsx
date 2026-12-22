import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, UsersRound } from 'lucide-react'
import { useLists } from '../context/ListsContext'
import { createList } from '../tasks/taskService'
import styles from './Page.module.css'
import l from './Lists.module.css'

const MAX_NAME = 60

/** First letters of a name, for the small member circles */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || '?'

/** The shared lists the user belongs to, and a way to start one. */
export default function Lists() {
  const { lists, reload } = useLists()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim() || busy) return
    setBusy(true)
    setError(null)
    try {
      const list = await createList(name.trim())
      await reload()
      navigate(`/lists/${list.id}`)
    } catch (err) {
      setError((err as Error).message || 'Could not create the list')
      setBusy(false)
    }
  }

  return (
    <main className={styles.main}>
      <div>
        <h1 className={styles.heading}>Shared lists</h1>
        <p className={styles.sub}>Plan with your household or friends. Everyone on a list sees its tasks, and any task can be given to one person</p>
      </div>

      <form className={l.create} onSubmit={submit}>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New list, like Home or Trip to Goa"
          maxLength={MAX_NAME}
          aria-label="List name"
        />
        <button type="submit" disabled={!name.trim() || busy}>
          <Plus size={16} strokeWidth={1.75} />
          Create
        </button>
      </form>
      {error && <p className={l.error}>{error}</p>}

      {lists.length === 0 ? (
        <div className={l.emptyCard}>
          <UsersRound size={22} strokeWidth={1.5} aria-hidden="true" />
          <p>No shared lists yet. Create one, then send its invite link to the people you plan with</p>
        </div>
      ) : (
        <ul className={l.cards}>
          {lists.map((list) => (
            <li key={list.id}>
              <Link to={`/lists/${list.id}`} className={l.cardLink}>
                <span className={l.cardName}>{list.name}</span>
                <span className={l.cardMeta}>
                  <span className={l.faces} aria-hidden="true">
                    {list.members.slice(0, 4).map((m) => (
                      <span key={m.userId} className={l.face}>
                        {initials(m.name)}
                      </span>
                    ))}
                  </span>
                  {list.members.length} member{list.members.length === 1 ? '' : 's'}
                  {list.role === 'OWNER' ? ', yours' : ''}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
