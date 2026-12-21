import { type ReactNode, useEffect, useState } from 'react'
import Header from './Header'
import Sidebar from './Sidebar'
import BottomNav from './BottomNav'
import Footer from './Footer'
import { useAuth } from '../context/AuthContext'
import styles from './Layout.module.css'

const PHONE_QUERY = '(max-width: 860px)'

export default function Layout({ children }: { children: ReactNode }) {
  const { isGuest } = useAuth()
  const [isPhone, setIsPhone] = useState(() => window.matchMedia(PHONE_QUERY).matches)

  useEffect(() => {
    const mq = window.matchMedia(PHONE_QUERY)
    const update = () => setIsPhone(mq.matches)
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])

  const showNav = !isGuest

  return (
    <div className={`${styles.shell} ${isPhone && showNav ? styles.withBottomNav : ''}`}>
      {showNav && !isPhone && <Sidebar />}
      <div className={styles.column}>
        <Header isPhone={isPhone} showBrand={isPhone || !showNav} />
        <div className={styles.content}>{children}</div>
        {!(isPhone && showNav) && <Footer />}
      </div>
      {showNav && isPhone && <BottomNav />}
    </div>
  )
}
