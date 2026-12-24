# Task Reminder frontend

React 19, Vite 7, TypeScript, CSS modules. Port 5179. The app shell (sign-in with refresh on 401,
theme, header with "All Eternivity apps", sidebar, phone bottom bar) is the Password Vault one.

- `/` open tasks with a quick-add bar, `/done` finished tasks, `/profile` with the morning email switch.
- Open tasks are stacked by category once any task has one: highest priority first, then nearest due date.
  Groups fold from their heading, remembered per device.
- A task can have up to 10 reminders. Editing sends back the exact saved times, so a dismissed reminder
  stays dismissed.
- `ReminderWatcher` asks the backend for due reminders every minute while the app is open and shows
  them in the corner (and as system notifications when allowed).
- The user sync sends the browser's time zone, so the 09:00 email follows the user.

```
npm run dev     # needs eternivity-auth on 8080 and the backend on 8084
npm run build
npm run lint
```

Pushes to `main` are linted and built on GitHub, then installed on the Pi by its runner.
