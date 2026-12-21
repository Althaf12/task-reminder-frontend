# Task Reminder frontend

React 19, Vite 7, TypeScript, CSS modules. Port 5179. The app shell (sign-in with refresh on 401,
theme, header with "All Eternivity apps", sidebar, phone bottom bar) is the Password Vault one.

- `/` open tasks with a quick-add bar, `/done` finished tasks, `/profile`.
- `ReminderWatcher` asks the backend for due reminders every minute while the app is open and shows
  them in the corner (and as system notifications when allowed).

```
npm run dev     # needs eternivity-auth on 8080 and the backend on 8084
npm run build
npm run lint
```
