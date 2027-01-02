---
"node-schedule": patch
---

Respect an explicit zero end in `Range(0, 0)` so a rule restricted to second zero fires once per minute.
