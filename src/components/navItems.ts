import { CalendarDays, ChartNoAxesColumn, CircleCheck, ListTodo, UserRound, UsersRound, type LucideIcon } from 'lucide-react'

export interface NavItem {
  path: string
  label: string
  icon: LucideIcon
  /** Only in the phone bottom bar; on desktop it lives in the account menu */
  phoneOnly?: boolean
  /** Only in the sidebar; on phones it is reached from another page */
  desktopOnly?: boolean
}

export const navItems: NavItem[] = [
  { path: '/', label: 'Tasks', icon: ListTodo },
  { path: '/calendar', label: 'Calendar', icon: CalendarDays },
  { path: '/lists', label: 'Lists', icon: UsersRound },
  { path: '/review', label: 'Review', icon: ChartNoAxesColumn },
  // On phones, Done is linked from Review
  { path: '/done', label: 'Done', icon: CircleCheck, desktopOnly: true },
  { path: '/profile', label: 'Profile', icon: UserRound, phoneOnly: true },
]

export const isActivePath = (path: string, current: string) =>
  path === '/' ? current === '/' : current.startsWith(path)
