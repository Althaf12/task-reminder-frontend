import { describeRepeat, WEEKDAYS, WORKDAYS, type Repeat, type RepeatUnit, type Weekday } from '../tasks/recurrence'
import styles from './TaskForm.module.css'

type Preset = 'NONE' | 'DAY' | 'WEEKDAYS' | 'WEEK' | 'MONTH' | 'YEAR' | 'CUSTOM'

const PRESETS: { value: Preset; label: string }[] = [
  { value: 'NONE', label: 'Does not repeat' },
  { value: 'DAY', label: 'Every day' },
  { value: 'WEEKDAYS', label: 'Every weekday' },
  { value: 'WEEK', label: 'Every week' },
  { value: 'MONTH', label: 'Every month' },
  { value: 'YEAR', label: 'Every year' },
  { value: 'CUSTOM', label: 'Custom…' },
]

const UNITS: { value: RepeatUnit; label: string }[] = [
  { value: 'DAY', label: 'days' },
  { value: 'WEEK', label: 'weeks' },
  { value: 'MONTH', label: 'months' },
  { value: 'YEAR', label: 'years' },
]

const SHORT: Record<Weekday, string> = {
  MONDAY: 'M', TUESDAY: 'T', WEDNESDAY: 'W', THURSDAY: 'T', FRIDAY: 'F', SATURDAY: 'S', SUNDAY: 'S',
}

function presetOf(r: Repeat | null): Preset {
  if (!r) return 'NONE'
  if (r.every !== 1) return 'CUSTOM'
  if (r.unit === 'WEEK' && r.weekdays?.length) {
    return r.weekdays.length === 5 && WORKDAYS.every((d) => r.weekdays!.includes(d)) ? 'WEEKDAYS' : 'CUSTOM'
  }
  return r.unit
}

interface Props {
  value: Repeat | null
  onChange: (value: Repeat | null) => void
  /** Whether the custom details are open; kept by the form so "Custom" stays open while editing */
  custom: boolean
  onCustomChange: (custom: boolean) => void
}

/** A select of common repeats, with a custom rule: every N days, weeks on chosen days, months or years. */
export function RepeatSelect({ value, onChange, custom, onCustomChange }: Props) {
  const preset = custom ? 'CUSTOM' : presetOf(value)
  const choose = (p: Preset) => {
    onCustomChange(p === 'CUSTOM')
    if (p === 'NONE') onChange(null)
    else if (p === 'WEEKDAYS') onChange({ unit: 'WEEK', every: 1, weekdays: [...WORKDAYS] })
    else if (p === 'CUSTOM') onChange(value ?? { unit: 'WEEK', every: 1 })
    else onChange({ unit: p, every: 1 })
  }
  return (
    <label className={styles.field}>
      <span>Repeat</span>
      <select value={preset} onChange={(e) => choose(e.target.value as Preset)}>
        {PRESETS.map((p) => (
          <option key={p.value} value={p.value}>
            {p.label}
          </option>
        ))}
      </select>
    </label>
  )
}

/** The custom rule's details, under the form's first rows. */
export function RepeatDetails({ value, onChange }: { value: Repeat; onChange: (value: Repeat) => void }) {
  const toggleDay = (d: Weekday) => {
    const days = new Set(value.weekdays ?? [])
    if (days.has(d)) days.delete(d)
    else days.add(d)
    onChange({ ...value, weekdays: WEEKDAYS.filter((x) => days.has(x)) })
  }
  return (
    <div className={styles.repeatBox}>
      <div className={styles.repeatRow}>
        <span>Every</span>
        <input
          type="number"
          min={1}
          max={365}
          value={value.every}
          aria-label="Repeat every"
          onChange={(e) => onChange({ ...value, every: Math.max(1, Math.min(365, Number(e.target.value) || 1)) })}
        />
        <select
          value={value.unit}
          aria-label="Repeat unit"
          onChange={(e) => onChange({ unit: e.target.value as RepeatUnit, every: value.every })}
        >
          {UNITS.map((u) => (
            <option key={u.value} value={u.value}>
              {u.label}
            </option>
          ))}
        </select>
        {value.unit === 'MONTH' && (
          <>
            <span>on day</span>
            <input
              type="number"
              min={1}
              max={31}
              value={value.monthDay ?? ''}
              placeholder="due"
              aria-label="Day of the month"
              onChange={(e) => onChange({ ...value, monthDay: e.target.value ? Math.max(1, Math.min(31, Number(e.target.value))) : null })}
            />
          </>
        )}
      </div>
      {value.unit === 'WEEK' && (
        <div className={styles.days} role="group" aria-label="On these days">
          {WEEKDAYS.map((d) => (
            <button
              key={d}
              type="button"
              className={styles.day}
              aria-pressed={value.weekdays?.includes(d) ?? false}
              aria-label={d.charAt(0) + d.slice(1).toLowerCase()}
              onClick={() => toggleDay(d)}
            >
              {SHORT[d]}
            </button>
          ))}
        </div>
      )}
      <span className={styles.hint}>{describeRepeat(value)}</span>
    </div>
  )
}
