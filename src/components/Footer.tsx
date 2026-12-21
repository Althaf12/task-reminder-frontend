import styles from './Footer.module.css'

export default function Footer() {
  return (
    <footer className={styles.footer}>
      © {new Date().getFullYear()} Task Reminder · Part of Eternivity
    </footer>
  )
}
