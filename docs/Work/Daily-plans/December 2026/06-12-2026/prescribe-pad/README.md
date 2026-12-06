# Prescribe pad — daily batches

> **Product plan:** [`v1.md`](../../../../Product%20plans/prescribe-pad/v1.md)
> **Governing docs:** [`COCKPIT.md`](../../../../../Reference/product/cockpit/COCKPIT.md) · [`FRONTEND_STANDARDS.md`](../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

On 6 Dec 2026 the owner chose two ways to write a visit: a single page called Prescribe, and the SOAP tabs that exist today, with a switch between them (PP-1, PP-6). Prescribe shows eleven sections in one scroll by default (PP-3). Both modes edit the same visit, so the saved visit and the printed prescription do not change (PP-1). The SOAP tabs stay as they are (PP-5).

| Phase | Folder | Status | Batch plan | Execution order |
|---|---|---|---|---|
| 1 — tab | [`p1-tab/`](./p1-tab/) | 🔄 In progress. `pad-01` to `pad-05` done and walked in the browser 6 Dec 2026 (`pad-06`: all flows pass). Migration `297` applied. Not committed. Left: the owner's look and one real video call. | [`plan-p1-prescribe-pad-tab-batch.md`](./p1-tab/plan-p1-prescribe-pad-tab-batch.md) | [`Tasks/EXECUTION-ORDER-p1-prescribe-pad-tab.md`](./p1-tab/Tasks/EXECUTION-ORDER-p1-prescribe-pad-tab.md) |
| 2 — arrange | [`p2-arrange/`](./p2-arrange/) | 🔄 Built and walked 6 Dec 2026 (`pad-11`: every gate item passes). Migration `299` applied. Not committed. Left: the owner's look (`pad-09`), a real hand drag, one real send, and the save-on-leave decision (typed medicines: decided, leave as is). | [`plan-p2-prescribe-pad-arrange-batch.md`](./p2-arrange/plan-p2-prescribe-pad-arrange-batch.md) | [`Tasks/EXECUTION-ORDER-p2-prescribe-pad-arrange.md`](./p2-arrange/Tasks/EXECUTION-ORDER-p2-prescribe-pad-arrange.md) |
| 3 — finish | [`p3-finish/`](./p3-finish/) | 🔄 In progress. `pad-12` done and walked in both modes 6 Dec 2026, not committed. `pad-13` built, tested and walked at phone, tablet and desktop widths 6 Dec 2026, not committed; waiting for the owner's look on a phone. `pad-14` built 6 Dec 2026: the new-doctor default is ready and off (a config date, no migration), AxoAid's guide and `COCKPIT.md` cover both modes. `pad-15` close gate walked 6 Dec 2026, not committed: same visit gives the same saved visit, PDF and patient text in both modes; five defects found and fixed (half-entered follow-up broke saves; allergy search crash; a new allergy not checked until reload; allergy alert could not be acknowledged; a voice/text visit hid Examination for every visit). The owner said yes 6 Dec 2026; the new-doctor default is on in the local backend (from 2026-12-06T16:52:45+00:00). Left: the same value on Render (the owner skipped a new-account test). | [`plan-p3-prescribe-pad-finish-batch.md`](./p3-finish/plan-p3-prescribe-pad-finish-batch.md) | [`Tasks/EXECUTION-ORDER-p3-prescribe-pad-finish.md`](./p3-finish/Tasks/EXECUTION-ORDER-p3-prescribe-pad-finish.md) |

**Prefix:** `pad`. Numbering never restarts. p1 uses `pad-01`…`06`, p2 `pad-07`…`11`, p3 `pad-12`…`15`. Next free: `pad-16`.

Inherit PP-1…PP-16 from the product plan. A test doctor and dummy patients only. Nobody is put in Prescribe mode by default until `pad-15` passes and the owner says so. The switch itself is on every doctor's screen from Phase 1; the product plan says what that means before launch.

**Related programs:** [cockpit-v3](../../../May%202026/30-05-2026/cockpit-v3/README.md) built the tabs and the top row this program adds to. [rx-fast-entry](../../../August%202026/30-08-2026/rx-fast-entry/) built field search and the `/` command bar that `pad-12` makes work in Prescribe mode.
