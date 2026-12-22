import { useEffect, useState } from 'react'
import { BellRing, Mail, Type } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { getPreferences, listTasks, updatePreferences } from '../tasks/taskService'
import { FONT_SIZE_OPTIONS, type FontSize, type Preferences } from '../tasks/types'
import { useTextSize } from '../context/TextSizeContext'
import { MAIN_SITE_URL } from '../auth/config'
import CalendarSettings from '../components/CalendarSettings'
import styles from './Page.module.css'
import p from './Profile.module.css'

/** "09:00:00" as the browser shows times, e.g. "9:00 AM" or "09:00". */
function formatTime(value: string): string {
  const [h, m] = value.split(':').map(Number)
  return new Date(2000, 0, 1, h, m).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

export default function Profile() {
  const { session, handleLogout } = useAuth()
  const [counts, setCounts] = useState<{ open: number; done: number } | null>(null)
  const [prefs, setPrefs] = useState<Preferences | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { fontSize, setFontSize } = useTextSize()
  const [sizeError, setSizeError] = useState<string | null>(null)

  const chooseSize = async (size: FontSize) => {
    setSizeError(null)
    try {
      await setFontSize(size)
    } catch {
      setSizeError('Could not save. Try again')
    }
  }

  useEffect(() => {
    listTasks()
      .then((all) => setCounts({ open: all.filter((t) => t.status === 'OPEN').length, done: all.filter((t) => t.status === 'DONE').length }))
      .catch(() => setCounts(null))
    getPreferences()
      .then(setPrefs)
      .catch(() => setPrefs(null))
  }, [])

  const toggle = async (key: 'dailyDigest' | 'reminderEmail') => {
    if (!prefs) return
    setSaving(true)
    setError(null)
    try {
      setPrefs(await updatePreferences({ [key]: !prefs[key] }))
    } catch {
      setError('Could not save. Try again')
    } finally {
      setSaving(false)
    }
  }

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

      <div className={styles.card}>
        <div className={p.setting}>
          <Mail size={18} strokeWidth={1.5} className={p.settingIcon} aria-hidden="true" />
          <div className={p.settingText}>
            <strong id="digest-label">Morning email</strong>
            <span>
              {prefs
                ? `Your unfinished tasks at ${formatTime(prefs.digestTime)} (${prefs.timeZone.replace(/_/g, ' ')}), on days you have any`
                : 'Your unfinished tasks each morning'}
            </span>
            {error && <span className={p.error}>{error}</span>}
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={prefs?.dailyDigest ?? false}
            aria-labelledby="digest-label"
            className={p.switch}
            onClick={() => toggle('dailyDigest')}
            disabled={!prefs || saving}
          >
            <span className={p.knob} />
          </button>
        </div>

        <div className={p.setting}>
          <BellRing size={18} strokeWidth={1.5} className={p.settingIcon} aria-hidden="true" />
          <div className={p.settingText}>
            <strong id="reminder-email-label">Reminder emails</strong>
            <span>A reminder that comes due while Task Reminder is closed is sent to your email</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={prefs?.reminderEmail ?? false}
            aria-labelledby="reminder-email-label"
            className={p.switch}
            onClick={() => toggle('reminderEmail')}
            disabled={!prefs || saving}
          >
            <span className={p.knob} />
          </button>
        </div>

        <div className={p.setting}>
          <Type size={18} strokeWidth={1.5} className={p.settingIcon} aria-hidden="true" />
          <div className={p.settingText}>
            <strong id="size-label">Text size</strong>
            <span>Saved to your account, so it follows you to other devices</span>
            {sizeError && <span className={p.error}>{sizeError}</span>}
          </div>
          <div className={p.sizes} role="radiogroup" aria-labelledby="size-label">
            {FONT_SIZE_OPTIONS.map((option) => (
              <button
                key={option.code}
                type="button"
                role="radio"
                aria-checked={fontSize === option.code}
                className={p.size}
                onClick={() => chooseSize(option.code)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className={styles.card}>
        <CalendarSettings />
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
