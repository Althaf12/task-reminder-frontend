import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import BrandMark from './BrandMark'
import { isActivePath, navItems } from './navItems'
import styles from './Sidebar.module.css'

export default function Sidebar() {
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('sidebar-collapsed') === 'true' } catch { return false }
  })

  useEffect(() => {
    try { localStorage.setItem('sidebar-collapsed', String(collapsed)) } catch { /* ignore */ }
  }, [collapsed])

  return (
    <aside className={`${styles.sidebar} ${collapsed ? styles.collapsed : ''}`}>
      <Link to="/" className={styles.brand} aria-label="Task Reminder">
        <BrandMark />
        <span className={styles.label}>Task Reminder</span>
      </Link>

      <nav className={styles.nav} aria-label="Main">
        {navItems.filter((item) => !item.phoneOnly).map(({ path, label, icon: Icon }) => (
          <Link
            key={path}
            to={path}
            className={`${styles.navItem} ${isActivePath(path, location.pathname) ? styles.active : ''}`}
            title={collapsed ? label : undefined}
            aria-current={isActivePath(path, location.pathname) ? 'page' : undefined}
          >
            <Icon size={18} strokeWidth={1.5} />
            <span className={styles.label}>{label === 'Activity' ? 'Activity log' : label}</span>
          </Link>
        ))}
      </nav>

      <button
        className={styles.collapse}
        onClick={() => setCollapsed((c) => !c)}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {collapsed ? <PanelLeftOpen size={18} strokeWidth={1.5} /> : <PanelLeftClose size={18} strokeWidth={1.5} />}
        <span className={styles.label}>Collapse</span>
      </button>
    </aside>
  )
}
