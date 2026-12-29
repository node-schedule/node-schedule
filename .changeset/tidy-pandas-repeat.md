---
'node-schedule': patch
---

Fix RecurrenceRule DST handling so a daily rule runs once when clocks go back and shifted past the gap when clocks go forward, matching cron expressions.
