# Clinical AI — daily batches

> **Product plan:** [`v1.md`](../../../../Product%20plans/clinical-ai/v1.md) · **Parked features:** [`more-features.md`](../../../../Product%20plans/clinical-ai/more-features.md)
> **Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
> **Before this program:** [`../launch-readiness/`](../launch-readiness/README.md)

On 26 Nov 2026 the owner made the **Halo Sense agent in the record** the first clinical AI phase and parked everything else for review. `p1-agent` is active. On 28 Nov 2026 the owner asked for a visit agent that talks like a modern assistant; that is `p2-conversation`. Drafts of the parked phases are kept in [`_parked/`](./_parked/README.md) and are not to be started.

| Phase | Folder | Status | Batch plan | Execution order |
|---|---|---|---|---|
| 1 — Halo Sense agent in the record | [`p1-agent/`](./p1-agent/) | **Active.** Coded 26 Nov 2026. Live walk 28 Nov 2026. Visit chat rework planned 28 Nov 2026 (`cai-58`…`62`). Gate `cai-57` is not passed. | [`plan-p1-clinical-ai-agent-batch.md`](./p1-agent/plan-p1-clinical-ai-agent-batch.md) | [`Tasks/EXECUTION-ORDER-p1-clinical-ai-agent.md`](./p1-agent/Tasks/EXECUTION-ORDER-p1-clinical-ai-agent.md) |
| 2 — Halo Sense that talks | [`p2-conversation/`](./p2-conversation/) | **Planned 28 Nov 2026.** Model-first visit agent, catalog trace-back, output safety check, streaming, live eval (`cai-63`…`70`). Its gate re-walks `cai-57`. | [`plan-p2-clinical-ai-conversation-batch.md`](./p2-conversation/plan-p2-clinical-ai-conversation-batch.md) | [`Tasks/EXECUTION-ORDER-p2-clinical-ai-conversation.md`](./p2-conversation/Tasks/EXECUTION-ORDER-p2-clinical-ai-conversation.md) |
| Everything else | [`_parked/`](./_parked/README.md) | Parked. The owner decides what to promote, one phase at a time. | [`more-features.md`](../../../../Product%20plans/clinical-ai/more-features.md) | — |

**Prefix:** `cai`. Numbering never restarts. p1 uses `cai-01`, `02`, `03`, `05`, `46` (foundation it needs) and `cai-52`…`62` (the agent and its chat). p2 uses `cai-63`…`70`. Next free: `cai-71`.

Inherit REG-1…12 and CA-1…13. The agent documents; it does not decide (AG-5, AG-6).
