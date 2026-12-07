# Browser recording — what is left for the owner

Written 6 Dec 2026, after the code for `bvr-04` to `bvr-19` was finished. Nothing is committed yet. Recording stays off for every real doctor (`RECORDING_MODE` defaults to `off`) until step 6.

Each item links to the task whose Notes hold the details.

## 1. Database (before deploy)

- [ ] Apply migration `300_consultation_recording_audit_rls.sql`. It turns on row-level security for the recording ledger, which no migration ever did. Then check that `select relrowsecurity from pg_class where relname = 'consultation_recording_audit';` returns `true`. ([bvr-19](p3-replay/Tasks/task-bvr-19-legal-and-reference-docs.md), Residuals)
- [x] `296` and `298`, applied 6 Dec 2026.

## 2. Commit and deploy

- [ ] Ask for the program's files to be committed. The branch also holds unrelated uncommitted work, so the commit should take only this program's files.
- [ ] Deploy. With `RECORDING_MODE=off`, Twilio stops recording and nothing is transcribed (Phase 1).
- [ ] At the same time, apply the "Part A" texts in [`bvr-19-drafts-for-owner.md`](p3-replay/Tasks/bvr-19-drafts-for-owner.md). This removes "Groq may receive consult audio". **Your decision:** this moves the clinical AI agreement and patient notice from version `2026-11-26` to the deploy date, so every doctor and patient who agreed before is asked again. The privacy page also needs a timing call, because of Meta's review.

## 3. Scheduler (after deploy)

Add three Render Cron Jobs. Each one calls the API with `CRON_SECRET`. The steps are in the archival runbook §9.2 and in the [bvr-09](p2-capture/Tasks/task-bvr-09-upload-and-assemble.md) Notes.

- [ ] `POST /cron/voice-capture-finish`: every minute
- [ ] `POST /cron/voice-cleanup`: every 15 minutes (`*/15 * * * *`). Until this runs, nothing that was not kept is ever deleted.
- [ ] `POST /cron/recording-auto-resume`: every 15 seconds if the scheduler allows, otherwise every minute. Without it, a pause that nobody ends lasts until the consult ends. ([bvr-12](p2-capture/Tasks/task-bvr-12-pause-on-browser-capture.md) §4.1)

## 4. Lawyer, in one sitting ([bvr-01](p0-decide/Tasks/task-bvr-01-counsel-questions.md))

- [ ] Questions 1, 3 and 4: consent, retention years, and erasure against the doctor's complaint or claim.
- [ ] 2.7.1: should the until-21 rule apply to every child, whatever the doctor's speciality? Today it sits on the paediatrics row only. If yes, a migration fixes the policy table **before retention deletion is ever switched on**. ([bvr-18](p3-replay/Tasks/task-bvr-18-retention-and-erasure.md) §1.2)
- [ ] 2.7.2: a doctor's account deletion. You chose to keep the recordings until retention ends; COMPLIANCE §F says to delete them.
- [ ] Look up the Supabase storage region (2.6).

## 5. Wording ([bvr-02](p0-decide/Tasks/task-bvr-02-notice-and-attestation-wording.md))

- [ ] Final read of the notice and the attestation, and a non-draft attestation version. Then the eight clauses go into `recording-attestation.ts`.
- [ ] Decide whether the server should require the attestation in browser mode too. Today only the consult launcher asks. (bvr-19 residual; decide at bvr-20)

## 6. Hands-on checks, then go-live

These need two team devices with microphones, a test doctor and dummy patients.

- [ ] A **separate test Supabase project.** Local and production share one today, and the deletion checks must never run on production. ([bvr-14](p2-capture/Tasks/task-bvr-14-clean-up-job.md) §4.3, [bvr-18](p3-replay/Tasks/task-bvr-18-retention-and-erasure.md) §1.4; runbook §9.4 and §10.6)
- [ ] [bvr-03](p0-decide/Tasks/task-bvr-03-browser-capture-trial.md): the device trial. It also settles piece size, caps and format.
- [ ] [bvr-15](p2-capture/Tasks/task-bvr-15-phase-2-gate.md): the Phase 2 walk.
- [ ] [bvr-20](p3-replay/Tasks/task-bvr-20-close-gate.md): the close gate and your go-live decision.
- [ ] At go-live: the "Part B" texts in the bvr-19 drafts, including the AxoAid guide text, and `RECORDING_MODE=browser`.

## Known limits, all recorded in the task Notes

- About 5 seconds just before a pause can be lost. Speech during a pause is never kept.
- A keep tick made on the end-call box is lost if the tab closes before it reaches the server. The recording then stays "not kept".
- In browser mode, every open consult tab reads the pause state every 3 seconds.
- Retention deletion stays behind `ARCHIVAL_HARD_DELETE_ENABLED`, which is off. Kept recordings are only listed, never deleted, until you turn it on after step 4.
- Test failures already on the branch, unrelated to this program:
  - 3 `RxSectionNav` tests;
  - 1 `complete-profile` test, from the Social work;
  - the older cron route tests, which fail to load because of an import from other uncommitted work.
