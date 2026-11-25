# Task lio-54: Phase 11 gate

## 📋 Task Overview

Walk streaming on the hosted app, not only on a laptop, and run the eval set. Record what happened. Do not invent a pass.

**Program / Phase:** liora · Phase 11 (streaming)
**Product plan:** [`v3.md`](../../../../../../Product%20plans/liora/v3.md)
**Batch:** [`plan-p11-liora-streaming-batch.md`](../plan-p11-liora-streaming-batch.md)
**Execution order:** [`EXECUTION-ORDER-p11-liora-streaming.md`](./EXECUTION-ORDER-p11-liora-streaming.md)
**Estimated Time:** 2 hours
**Status:** Walked on the laptop 25 Nov 2026. Gate not passed. Render was not deployed, so the hosted check is still open.

**Change Type:**
- [x] **Update existing** — the phase notes, after a real walk

**Current State:**
- ✅ **What exists:** `lio-51` through `lio-53` when this gate starts.
- ❌ **What's missing:** The deploy check, the walk, and the record.
- ⚠️ **Notes:** The owner has deployed the backend with phases 5 to 11 to Render, with `OPENAI_LIORA_MODEL` and `OPENAI_LIORA_REASONING_EFFORT` set there. A proxy between the browser and Render can hold back a stream. That is what this gate checks.

**Scope Guard:**
- Expected files touched: this task, the batch gate, the program index, v3's status
- A test doctor on the hosted app. No real patient

**Reference Documentation:**
- The batch plan's acceptance gate and **Design** section

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — a test doctor's asks
- [ ] **RLS verified?** Y — desk and editor refused before any event
- [ ] **Any PHI in logs?** No reply text in Render logs, audit, or console
- [ ] **External API or AI call?** Y — the test doctor's asks and the eval
  - [ ] **Consent + redaction confirmed?** Y
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Walk on Render
- [ ] 1.1 "What should I post this week?": first words within about two seconds, then the rest fills in. Record the time
- [ ] 1.2 On a Making card, "write a hook and caption": arrives whole, with **Check this** as before
- [ ] 1.3 On Settings, "Where do I set my fee?": arrives whole, with the Pricing link
- [ ] 1.4 A coach reply with a link: the link shows after the words, never JSON
- [ ] 1.5 **Stop** mid-reply: words stay, **Stopped.** shows, and Render's log shows the call ended
- [ ] 1.6 A masked question: **Sent as** shows before the reply
- [ ] 1.7 Phone width and a slow connection: still readable, still stoppable
- [ ] 1.8 Desk and editor refused. No words in logs, audit, or console

### 2. Evals
- [x] 2.1 `npm run liora:eval` passes. 25 Nov 2026: 28 pass, 0 miss, 20 read this, exit 0.

### 3. Record
- [ ] 3.1 Mark this task, the batch gate, and the program index with the date

---

## 📁 Files to Create/Update

- ⚠️ This task, the batch plan gate, the program index, `v3.md` status

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- If streaming works locally but not on Render, write that down and stop. Do not mark the gate.

---

## Local walk, 25 Nov 2026

The backend on this laptop, reached through the usual dev proxy. Not Render. The gate stays open.

- A coach paragraph streamed. First bytes at about 2.1 seconds, then the rest filled in. No JSON on screen. The API log has no question text.
- "What should I post this week?" came back as a title list, whole, which is what a title list does.
- On the open Making card, "write a hook and caption" arrived whole: the hook line for a post, then a caption. No **Check this** line on that caption.
- On Pricing, "Where do I set my fee?" arrived whole, with the Pricing link.
- "Where do I connect Instagram?" was replaced by the fallback line the first time. No link.
- Asked again on the Social board the same day: an **Integrations** button showed after the sentence. No JSON. The sentence also contained a raw markdown link, which the panel shows as plain text. No code change. The first miss stands as a one-off.
- **Stop** before the first word showed **Stopped.** and **Try again**. Words-stay was not seen on that click.
- A later **Stop**, after the first words of a coach sentence, left those words on screen, with **Stopped.** and **Try again**. The connection was slowed for that click, then put back.
- Two ordinary questions showed **Sent as**, because the existing mask treats "in" plus the next word as a place. The mask was not changed.
- A phone-width panel still showed the box, close, and the Pricing link. A full slow-connection read was not done.
- Desk and editor were not signed in. The route test already refuses them before the handler. The audit table was not opened.

## ✅ Acceptance & Verification Criteria

- [ ] Streaming works on Render, or each miss is written down. Local misses are written above. Render is not done.

---

## 🔗 Related Tasks

- [`task-lio-50-phase-10-gate.md`](../../p10-smart-ideas/Tasks/task-lio-50-phase-10-gate.md) — the earlier gate

---

**Last Updated:** 2026-11-25
**Pattern:** The phase 5 gate.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
