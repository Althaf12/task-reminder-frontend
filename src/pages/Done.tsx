import TaskList from '../components/TaskList'
import styles from './Page.module.css'

export default function Done() {
  return (
    <main className={styles.main}>
      <h1 className={`${styles.heading} desktop-only`}>Done</h1>
      <TaskList status="DONE" empty="Finished tasks appear here" />
    </main>
  )
}
