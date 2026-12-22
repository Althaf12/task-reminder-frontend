import { Link, useLocation } from 'react-router-dom'
import { isActivePath, navItems } from './navItems'
import styles from './BottomNav.module.css'

/** Phone navigation, like Cricket Scorer: five places along the bottom edge. */
export default function BottomNav() {
  const location = useLocation()
  return (
    <nav className={styles.bar} aria-label="Main">
      {navItems.filter((item) => !item.desktopOnly).map(({ path, label, icon: Icon }) => {
        const active = isActivePath(path, location.pathname)
        return (
          <Link
            key={path}
            to={path}
            className={`${styles.item} ${active ? styles.active : ''}`}
            aria-current={active ? 'page' : undefined}
          >
            <Icon size={22} strokeWidth={1.5} />
            <span>{label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
