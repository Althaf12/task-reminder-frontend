import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CalendarDays, Check, Copy, Rss } from 'lucide-react'
import { createFeed, deleteFeed, disconnectGoogle, getIntegrations, googleConnectUrl, syncGoogle } from '../tasks/taskService'
import type { Integrations } from '../tasks/types'
import { formatWhen } from '../tasks/time'
import p from '../pages/Profile.module.css'
import c from './CalendarSettings.module.css'

const GOOGLE_RESULT: Record<string, string> = {
  connected: 'Google Calendar is connected. Your tasks appear in a calendar called Task Reminder',
  cancelled: 'Google Calendar was not connected',
  error: 'Google Calendar could not be connected. Try again',
}

/**
 * Two ways to see tasks in a calendar app: Google Calendar sync (tasks are written into a calendar of their
 * own), and a private read-only feed link that any calendar app can subscribe to.
 */
export default function CalendarSettings() {
  const [params, setParams] = useSearchParams()
  const [state, setState] = useState<Integrations | null>(null)
  const [feedUrl, setFeedUrl] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(() => GOOGLE_RESULT[params.get('google') ?? ''] ?? null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setState(await getIntegrations())
    } catch {
      setState(null)
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the calendar settings
    void load()
  }, [load])

  // The result of Google's consent page arrives as ?google=...; show it once and tidy the address
  useEffect(() => {
    if (params.has('google')) {
      params.delete('google')
      setParams(params, { replace: true })
    }
  }, [params, setParams])

  const act = async (work: () => Promise<void>, fallback: string) => {
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      await work()
    } catch (err) {
      setError((err as Error).message || fallback)
    } finally {
      setBusy(false)
    }
  }

  const google = state?.google
  const broken = google?.status === 'BROKEN'
  const connect = () =>
    act(async () => {
      const { url } = await googleConnectUrl()
      window.location.href = url
    }, 'Could not reach Google')
  const copy = async () => {
    if (!feedUrl) return
    try {
      await navigator.clipboard.writeText(feedUrl)
      setCopied(true)
    } catch {
      setError('Copy did not work. Select the link and copy it')
    }
  }

  return (
    <div className={c.wrap}>
      <h2 className={c.head}>Calendars</h2>
      {message && <p className={c.message}>{message}</p>}
      {error && <p className={c.error}>{error}</p>}

      {google?.available !== false && (
        <div className={`${p.setting} ${c.top}`}>
          <CalendarDays size={18} strokeWidth={1.5} className={p.settingIcon} aria-hidden="true" />
          <div className={p.settingText}>
            <strong>Google Calendar</strong>
            {!google ? (
              <span>&nbsp;</span>
            ) : google.connected ? (
              <>
                <span>
                  {google.email ? `Connected as ${google.email}. ` : 'Connected. '}
                  Open tasks with a time appear in a calendar called Task Reminder, with your reminders as alerts
                </span>
                {broken ? (
                  <span className={p.error}>Updates have stopped. Connect again with the same Google account to continue</span>
                ) : (
                  <span className={c.meta}>{google.lastSyncAt ? `Last updated ${formatWhen(google.lastSyncAt)}` : 'Waiting for the first update'}</span>
                )}
                {google.lastError && !broken && <span className={p.error}>{google.lastError}</span>}
              </>
            ) : (
              <span>Put your open tasks into your Google Calendar, kept up to date as you change them. Task Reminder only touches the calendar it creates</span>
            )}
            {google && (
              <div className={c.actions}>
                {google.connected ? (
                  <>
                    {broken ? (
                      <button className={`${c.btn} ${c.primary}`} disabled={busy} onClick={connect}>
                        Connect again
                      </button>
                    ) : (
                      <button
                        className={c.btn}
                        disabled={busy}
                        onClick={() =>
                          act(async () => {
                            const status = await syncGoogle()
                            setState((s) => (s ? { ...s, google: status } : s))
                            if (status.status !== 'BROKEN') setMessage('Google Calendar is up to date')
                          }, 'Could not update Google Calendar')
                        }
                      >
                        Update now
                      </button>
                    )}
                    <button
                      className={c.btn}
                      disabled={busy}
                      onClick={() => {
                        const warning = broken
                          ? 'Disconnect Google Calendar? The Task Reminder calendar may stay in your Google account, where you can delete it'
                          : 'Disconnect Google Calendar? The Task Reminder calendar is removed from your Google account'
                        if (!window.confirm(warning)) return
                        void act(async () => {
                          await disconnectGoogle()
                          await load()
                          setMessage('Google Calendar is disconnected')
                        }, 'Could not disconnect')
                      }}
                    >
                      Disconnect
                    </button>
                  </>
                ) : (
                  <button
                    className={`${c.btn} ${c.primary}`}
                    disabled={busy}
                    onClick={connect}
                  >
                    Connect Google Calendar
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <div className={`${p.setting} ${c.top}`}>
        <Rss size={18} strokeWidth={1.5} className={p.settingIcon} aria-hidden="true" />
        <div className={p.settingText}>
          <strong>Calendar link</strong>
          <span>
            {feedUrl
              ? 'Add this link to Apple Calendar, Outlook or any calendar app as a subscription. Keep it private: anyone with it can see your tasks'
              : state?.feed.active
                ? 'A link is active. It is shown only once; make a new one to copy it again, and the old one stops working'
                : 'A private, read-only link that any calendar app can subscribe to'}
          </span>
          {feedUrl && (
            <div className={c.linkRow}>
              <input readOnly value={feedUrl} onFocus={(e) => e.target.select()} aria-label="Calendar link" />
              <button className={c.btn} onClick={copy}>
                {copied ? <Check size={16} strokeWidth={1.75} /> : <Copy size={16} strokeWidth={1.5} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          )}
          {state && (
            <div className={c.actions}>
              <button
                className={c.btn}
                disabled={busy}
                onClick={() =>
                  act(async () => {
                    const { url } = await createFeed()
                    setFeedUrl(url)
                    setCopied(false)
                    await load()
                  }, 'Could not make a link')
                }
              >
                {state.feed.active || feedUrl ? 'New link' : 'Make a link'}
              </button>
              {(state.feed.active || feedUrl) && (
                <button
                  className={c.btn}
                  disabled={busy}
                  onClick={() =>
                    act(async () => {
                      await deleteFeed()
                      setFeedUrl(null)
                      await load()
                    }, 'Could not turn the link off')
                  }
                >
                  Turn off
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
