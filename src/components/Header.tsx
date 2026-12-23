import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { LayoutGrid, LogOut, Moon, Sun, UserRound } from 'lucide-react'
import { MAIN_SITE_URL } from '../auth/config'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import BrandMark from './BrandMark'
import styles from './Header.module.css'

const TITLES: Record<string, string> = {
  '/': 'Tasks',
  '/calendar': 'Calendar',
  '/lists': 'Shared lists',
  '/review': 'Your week',
  '/done': 'Done',
  '/profile': 'Profile',
}

interface HeaderProps {
  isPhone?: boolean
  showBrand?: boolean
}

export default function Header({ isPhone = false, showBrand = false }: HeaderProps) {
  const { session, isGuest, handleLogin, handleLogout } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  // The photo that failed to load, so the initial shows instead of a broken image.
  const [brokenImage, setBrokenImage] = useState<string | null>(null)
  const image = session?.profileImageUrl !== brokenImage ? session?.profileImageUrl : undefined
  const menuRef = useRef<HTMLDivElement>(null)

  const themeLabel = theme === 'dark' ? 'Use light theme' : 'Use dark theme'

  useEffect(() => {
    if (!menuOpen) return
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [menuOpen])

  // Close the menu after navigating (adjusting state during render, not in an effect)
  const [menuPath, setMenuPath] = useState(location.pathname)
  if (menuPath !== location.pathname) {
    setMenuPath(location.pathname)
    setMenuOpen(false)
  }

  return (
    <header className={`${styles.header} ${showBrand ? styles.capsule : ''}`}>
      <div className={styles.left}>
        {showBrand && (
          <Link to="/" className={styles.brand} aria-label="Task Reminder">
            <BrandMark />
            {(isGuest || !isPhone) && <span>Task Reminder</span>}
          </Link>
        )}
        {!isGuest && isPhone && (
          <h1 className={styles.title}>{TITLES[location.pathname] ?? (location.pathname.startsWith('/lists/') ? 'Shared list' : 'Tasks')}</h1>
        )}
      </div>

      <div className={styles.controls}>
        <button className={styles.iconBtn} onClick={toggleTheme} title={themeLabel} aria-label={themeLabel}>
          {theme === 'dark' ? <Sun size={18} strokeWidth={1.5} /> : <Moon size={18} strokeWidth={1.5} />}
        </button>

        {isGuest ? (
          <button className={styles.signInBtn} onClick={handleLogin}>
            Sign in
          </button>
        ) : (
          <div className={styles.profile} ref={menuRef}>
            <button
              className={styles.avatar}
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="Account menu"
              aria-expanded={menuOpen}
            >
              {image ? (
                <img src={image} alt="" referrerPolicy="no-referrer" onError={() => setBrokenImage(image)} />
              ) : (
                (session?.username ?? '?').charAt(0).toUpperCase()
              )}
            </button>
            {menuOpen && (
              <div className={styles.menu} role="menu">
                {session?.username && (
                  <div className={styles.who}>
                    <strong>{session.username}</strong>
                    {session.email && <small>{session.email}</small>}
                  </div>
                )}
                <Link to="/profile" className={styles.menuItem} role="menuitem">
                  <UserRound size={16} strokeWidth={1.5} />
                  Profile
                </Link>
                <a href={MAIN_SITE_URL} className={styles.menuItem} role="menuitem">
                  <LayoutGrid size={16} strokeWidth={1.5} />
                  All Eternivity apps
                </a>
                <button className={styles.menuItem} onClick={handleLogout} role="menuitem">
                  <LogOut size={16} strokeWidth={1.5} />
                  Sign out
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  )
}
