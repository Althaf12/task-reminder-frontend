import { useEffect, type ReactNode } from 'react'
import { Routes, Route } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ThemeProvider } from './context/ThemeContext'
import { TasksProvider } from './context/TasksContext'
import { TextSizeProvider } from './context/TextSizeContext'
import { ListsProvider } from './context/ListsContext'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import ReminderWatcher from './components/ReminderWatcher'
import Tasks from './pages/Tasks'
import Done from './pages/Done'
import Profile from './pages/Profile'
import CalendarPage from './pages/Calendar'
import Lists from './pages/Lists'
import ListPage from './pages/ListPage'
import Join from './pages/Join'
import Review from './pages/Review'
import { syncUser } from './tasks/taskService'

/** Records the visit once per session, as the other apps do, with the name other list members see. */
function UserSync() {
  const { session, isGuest, isAuthChecked } = useAuth()
  const email = session?.email
  const name = session?.username
  useEffect(() => {
    if (isAuthChecked && !isGuest && email) void syncUser(email, name).catch(() => undefined)
  }, [isAuthChecked, isGuest, email, name])
  return null
}

const signedIn = (page: ReactNode) => <ProtectedRoute>{page}</ProtectedRoute>

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <TextSizeProvider>
          <TasksProvider>
            <ListsProvider>
              <UserSync />
              <Layout>
                <Routes>
                  <Route path="/" element={<Tasks />} />
                  <Route path="/calendar" element={signedIn(<CalendarPage />)} />
                  <Route path="/lists" element={signedIn(<Lists />)} />
                  <Route path="/lists/:id" element={signedIn(<ListPage />)} />
                  {/* Join explains itself to guests, so it is not behind sign-in */}
                  <Route path="/join/:token" element={<Join />} />
                  <Route path="/review" element={signedIn(<Review />)} />
                  <Route path="/done" element={signedIn(<Done />)} />
                  <Route path="/profile" element={signedIn(<Profile />)} />
                </Routes>
              </Layout>
              <ReminderWatcher />
            </ListsProvider>
          </TasksProvider>
        </TextSizeProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}
