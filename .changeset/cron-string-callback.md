---
"node-schedule": patch
---

Fix `scheduleJob(cronString, method, callback)` returning `null` because the cron string was mistaken for a job name.
