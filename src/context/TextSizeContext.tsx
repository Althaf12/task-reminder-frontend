import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { useAuth } from './AuthContext'
import { getPreferences, updatePreferences } from '../tasks/taskService'
import type { FontSize } from '../tasks/types'

/** Kept on the device too, so the page opens at the right size before the server answers. */
const STORAGE_KEY = 'tr-font-size'

/** 1rem as a share of the browser's 16px: 13, 14 or 15px, as in Expense Tracker. */
const ROOT_SIZE: Record<FontSize, string> = { S: '81.25%', M: '87.5%', L: '93.75%' }

const isFontSize = (value: unknown): value is FontSize => value === 'S' || value === 'M' || value === 'L'

function storedSize(): FontSize {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    if (isFontSize(value)) return value
  } catch { /* ignore */ }
  return 'S'
}

function apply(size: FontSize) {
  document.documentElement.style.fontSize = ROOT_SIZE[size]
  try {
    localStorage.setItem(STORAGE_KEY, size)
  } catch { /* ignore */ }
}

interface TextSizeValue {
  fontSize: FontSize
  /** Applies at once; signed-in users also save it to their preferences. */
  setFontSize: (size: FontSize) => Promise<void>
}

const TextSizeContext = createContext<TextSizeValue | undefined>(undefined)

export function TextSizeProvider({ children }: { children: ReactNode }) {
  const { isAuthChecked, isGuest, session } = useAuth()
  const [fontSize, setFontSizeState] = useState<FontSize>(storedSize)
  const signedIn = isAuthChecked && !isGuest && !!session

  useEffect(() => apply(fontSize), [fontSize])

  // The saved choice follows the account to other devices
  useEffect(() => {
    if (!signedIn) return
    let cancelled = false
    getPreferences()
      .then((prefs) => {
        if (!cancelled && isFontSize(prefs.fontSize)) setFontSizeState(prefs.fontSize)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [signedIn])

  const setFontSize = useCallback(
    async (size: FontSize) => {
      const previous = fontSize
      setFontSizeState(size)
      if (!signedIn) return
      try {
        await updatePreferences({ fontSize: size })
      } catch (error) {
        setFontSizeState(previous)
        throw error
      }
    },
    [fontSize, signedIn],
  )

  return <TextSizeContext.Provider value={{ fontSize, setFontSize }}>{children}</TextSizeContext.Provider>
}

export function useTextSize(): TextSizeValue {
  const value = useContext(TextSizeContext)
  if (!value) throw new Error('useTextSize must be used inside TextSizeProvider')
  return value
}
