import { CircleCheck, ListTodo, UserRound, type LucideIcon } from 'lucide-react'

export interface NavItem {
  path: string
  label: string
  icon: LucideIcon
  /** Only in the phone bottom bar; on desktop it lives in the account menu */
  phoneOnly?: boolean
}

export const navItems: NavItem[] = [
  { path: '/', label: 'Tasks', icon: ListTodo },
  { path: '/done', label: 'Done', icon: CircleCheck },
  { path: '/profile', label: 'Profile', icon: UserRound, phoneOnly: true },
]

export const isActivePath = (path: string, current: string) =>
  path === '/' ? current === '/' : current.startsWith(path)
