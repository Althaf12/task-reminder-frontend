import { useEffect } from 'react'
import { Routes, Route } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ThemeProvider } from './context/ThemeContext'
import { TasksProvider } from './context/TasksContext'
import { TextSizeProvider } from './context/TextSizeContext'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import ReminderWatcher from './components/ReminderWatcher'
import Tasks from './pages/Tasks'
import Done from './pages/Done'
import Profile from './pages/Profile'
import { syncUser } from './tasks/taskService'

/** Records the visit once per session, as the other apps do. */
function UserSync() {
  const { session, isGuest, isAuthChecked } = useAuth()
  const email = session?.email
  useEffect(() => {
    if (isAuthChecked && !isGuest && email) void syncUser(email).catch(() => undefined)
  }, [isAuthChecked, isGuest, email])
  return null
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <TextSizeProvider>
          <TasksProvider>
            <UserSync />
            <Layout>
              <Routes>
                <Route path="/" element={<Tasks />} />
                <Route
                  path="/done"
                  element={
                    <ProtectedRoute>
                      <Done />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/profile"
                  element={
                    <ProtectedRoute>
                      <Profile />
                    </ProtectedRoute>
                  }
                />
              </Routes>
            </Layout>
            <ReminderWatcher />
          </TasksProvider>
        </TextSizeProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}
