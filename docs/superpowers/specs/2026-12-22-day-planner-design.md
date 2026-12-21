# Task Reminder: "day planner" identity

**Intent:** Task Reminder looked like Password Vault (same shell, font and graphite). It should feel like its own product, the way Cricket Scorer does. Approved by the owner on 2026-12-22.

**Approaches:** (1) identity through tokens, type and a few signature pieces, layouts kept (picked: the apps are mostly token-driven, so this reaches every screen); (2) full layout rework of every screen (more than asked); (3) colour swap only (would still look like the vault).

**Design**
- Light and airy by default (dark theme kept): cool white `#f5f8fb`, white cards, ink `#11201d`, teal `#0f8f7e`, sunny yellow `#ffcf3a` only for what is due today. Dark: deep teal-ink `#0d1716`, teal `#3cc7b1`, same yellow.
- Type: Figtree (rounded, friendly) for everything; headings 700.
- Signature: open tasks grouped down a timeline as Overdue, Today, Tomorrow, This week, Later, No date; a ring in the page header fills as today's tasks get done; ticking a task draws its check.
- Quick add is one large rounded field ("What needs doing?") that opens the details on typing.
- Guest page: headline plus a small planner built in code.

**Non-goals:** no API, data or behaviour change; sign-in unchanged. **Anti-goals:** looking like the vault again; looping motion.
