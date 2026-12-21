---
"node-schedule": patch
---

Keep the running job count accurate when an invocation throws synchronously, so graceful shutdown still waits for other invocations.
