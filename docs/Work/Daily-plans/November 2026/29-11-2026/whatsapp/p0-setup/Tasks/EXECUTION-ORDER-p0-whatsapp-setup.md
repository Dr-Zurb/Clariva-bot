# Execution order — p0 WhatsApp setup

> Sibling document of [`plan-p0-whatsapp-setup-batch.md`](../plan-p0-whatsapp-setup-batch.md).

**Who:** the owner, with Claude guiding and drafting. No code.

Counsel and the Meta account do not depend on each other, so both start on day one. Templates can be drafted at once. They can be submitted once WhatsApp is added to the app (`wam-02` step 2), because the templates belong to the WhatsApp account.

```
Day 1 (two lanes):
  Lane α  ──── wam-01 (S, owner)          question to counsel, added to L10
  Lane β  ──── wam-02 steps 1–5 (M, owner) needs-more-info, add WhatsApp, token, number, payment

Day 1–2:
  Lane β  ──── wam-03 (M, Claude drafts → owner approves → owner submits)

After wam-08 is deployed (Phase 1):
  Lane β  ──── wam-02 step 6               webhook URL + subscribe
```

**Wall-clock:** 1–5 days, mostly waiting on Meta. **Owner time:** about 3 hours.

**Bottleneck:** Meta's review of the number's display name and of the templates. Rejected templates come back with a reason. Edit and resubmit the same day.

| Step | Task | Size | Who | Depends on |
|---|---|---|---|---|
| 0 | wam-01 | S | owner | — |
| 1 | wam-02 (steps 1–5) | M | owner | — |
| 2 | wam-03 | M | Claude, owner | wam-02 step 2 |
| 3 | wam-02 (step 6) | S | owner | wam-08 deployed |
