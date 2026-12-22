import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, Copy, Link2, Pencil, Trash2, UserMinus } from 'lucide-react'
import { useLists } from '../context/ListsContext'
import { useTasks } from '../context/TasksContext'
import QuickAdd from '../components/QuickAdd'
import TaskList from '../components/TaskList'
import { createInvite, deleteList, removeMember, renameList, stopInvite } from '../tasks/taskService'
import { initials } from './Lists'
import styles from './Page.module.css'
import l from './Lists.module.css'

const inviteUrl = (token: string) => `${window.location.origin}/join/${token}`

/** One shared list: its tasks, its people, and (for the owner) the invite link. */
export default function ListPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { lists, me, reload, listOf } = useLists()
  const { changed } = useTasks()
  const list = listOf(id)
  const [loaded, setLoaded] = useState(false)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [invite, setInvite] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // The lists load with the app; reload once so a list joined in another tab shows up
  useEffect(() => {
    let live = true
    void reload().finally(() => live && setLoaded(true))
    return () => {
      live = false
    }
  }, [reload])

  if (!list) {
    return (
      <main className={styles.main}>
        <Link to="/lists" className={l.back}>
          <ArrowLeft size={16} strokeWidth={1.5} /> Shared lists
        </Link>
        <p className={styles.sub}>{loaded || lists.length > 0 ? 'This list does not exist, or you are no longer on it' : '\u00a0'}</p>
      </main>
    )
  }

  const owner = list.role === 'OWNER'
  const act = async (work: () => Promise<unknown>, fallback: string) => {
    setError(null)
    try {
      await work()
    } catch (err) {
      setError((err as Error).message || fallback)
    }
  }

  const saveName = (e: FormEvent) => {
    e.preventDefault()
    const name = renaming?.trim()
    if (!name) return
    void act(async () => {
      await renameList(list.id, name)
      await reload()
      setRenaming(null)
    }, 'Could not rename the list')
  }

  const makeInvite = () =>
    act(async () => {
      const { token } = await createInvite(list.id)
      setInvite(inviteUrl(token))
      setCopied(false)
      await reload()
    }, 'Could not make a link')

  const copy = async () => {
    if (!invite) return
    try {
      await navigator.clipboard.writeText(invite)
      setCopied(true)
    } catch {
      setError('Copy did not work. Select the link and copy it')
    }
  }

  const leaveOrDelete = () => {
    const question = owner
      ? `Delete "${list.name}"? Its tasks stay, as private tasks of whoever they were given to, else of whoever added them`
      : `Leave "${list.name}"? Tasks you added stay on the list for the others`
    if (!window.confirm(question)) return
    void act(async () => {
      if (owner) await deleteList(list.id)
      else if (me) await removeMember(list.id, me)
      await reload()
      changed()
      navigate('/lists')
    }, owner ? 'Could not delete the list' : 'Could not leave the list')
  }

  return (
    <main className={styles.main}>
      <Link to="/lists" className={l.back}>
        <ArrowLeft size={16} strokeWidth={1.5} /> Shared lists
      </Link>

      {renaming !== null ? (
        <form className={l.create} onSubmit={saveName}>
          <input value={renaming} onChange={(e) => setRenaming(e.target.value)} maxLength={60} aria-label="List name" autoFocus />
          <button type="submit" disabled={!renaming.trim()}>
            Save
          </button>
          <button type="button" className={l.quiet} onClick={() => setRenaming(null)}>
            Cancel
          </button>
        </form>
      ) : (
        <header className={l.titleRow}>
          <h1 className={styles.heading}>{list.name}</h1>
          {owner && (
            <button className={l.iconBtn} onClick={() => setRenaming(list.name)} aria-label="Rename list" title="Rename">
              <Pencil size={16} strokeWidth={1.5} />
            </button>
          )}
        </header>
      )}
      {error && <p className={l.error}>{error}</p>}

      <QuickAdd listId={list.id} />
      <TaskList status="OPEN" listId={list.id} empty="Nothing on this list yet. Add the first task above" />

      <section className={styles.card} aria-labelledby="people-head">
        <h2 id="people-head" className={l.sectionHead}>
          People
        </h2>
        <ul className={l.members}>
          {list.members.map((m) => (
            <li key={m.userId} className={l.member}>
              <span className={l.face}>{initials(m.name)}</span>
              <span className={l.memberName}>
                {m.userId === me ? `${m.name} (you)` : m.name}
                {m.owner && <span className={l.ownerTag}>Owner</span>}
              </span>
              {owner && !m.owner && (
                <button
                  className={l.iconBtn}
                  aria-label={`Remove ${m.name}`}
                  title="Remove from list"
                  onClick={() => {
                    if (!window.confirm(`Remove ${m.name}? Tasks they added pass to you; tasks given to them go back to nobody`)) return
                    void act(async () => {
                      await removeMember(list.id, m.userId)
                      await reload()
                      changed()
                    }, 'Could not remove them')
                  }}
                >
                  <UserMinus size={16} strokeWidth={1.5} />
                </button>
              )}
            </li>
          ))}
        </ul>

        {owner && (
          <div className={l.invite}>
            <div className={l.inviteText}>
              <strong>Invite link</strong>
              <span>
                {invite
                  ? 'Anyone signed in with this link joins the list. It works for 7 days'
                  : list.inviteActive
                    ? `A link is active until ${new Date(list.inviteExpiresAt!).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}. For safety it is shown only once; make a new one to copy it again`
                    : 'Make a link and send it to the people you plan with'}
              </span>
            </div>
            {invite && (
              <div className={l.linkRow}>
                <input readOnly value={invite} onFocus={(e) => e.target.select()} aria-label="Invite link" />
                <button onClick={copy}>
                  {copied ? <Check size={16} strokeWidth={1.75} /> : <Copy size={16} strokeWidth={1.5} />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            )}
            <div className={l.inviteActions}>
              <button className={l.quiet} onClick={makeInvite}>
                <Link2 size={16} strokeWidth={1.5} />
                {list.inviteActive || invite ? 'New link' : 'Make a link'}
              </button>
              {(list.inviteActive || invite) && (
                <button
                  className={l.quiet}
                  onClick={() =>
                    act(async () => {
                      await stopInvite(list.id)
                      setInvite(null)
                      await reload()
                    }, 'Could not turn the link off')
                  }
                >
                  Turn off link
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      <button className={l.danger} onClick={leaveOrDelete}>
        <Trash2 size={16} strokeWidth={1.5} />
        {owner ? 'Delete list' : 'Leave list'}
      </button>
    </main>
  )
}
