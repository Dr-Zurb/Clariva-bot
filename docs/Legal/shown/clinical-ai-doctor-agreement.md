# Clinical AI — doctor agreement

> **Pending, 6 Dec 2026 (`bvr-19`):** a draft change waits for the owner, to apply with the Phase 1 deploy that turns transcription off. Not applied. See [bvr-19 drafts](../../Work/Daily-plans/December%202026/06-12-2026/browser-recording/p3-replay/Tasks/bvr-19-drafts-for-owner.md) §A1.

The owner approved these sentences on 28 Nov 2026. A lawyer has not reviewed them.

- Version: `2026-11-26`
- Who sees it: the doctor, before clinical AI on a visit
- App source: `backend/src/services/chart-ai/agreement.ts`
- Language: English

Changing a sentence here does not change the app until `agreement.ts` changes and the version date moves. Doctors who already agreed are asked again.

1. Clinical AI sends the words you type or dictate about a visit to OpenAI, after the mask hides names, phone numbers, and emails it recognises.
2. Groq may receive consult audio for a transcript. The browser speech service may receive dictation audio. Zero data retention is not confirmed for any of these.
3. The purpose is to write what you said into the visit note. The model does not choose a diagnosis, a medicine, or a dose.
4. You stay responsible for the note and for every clinical decision.
5. Patient consent is collected as it rolls out. A patient who withdraws is not sent to the model again. Today’s chart parsing still runs while consent is missing.
6. Turning clinical AI off withdraws this agreement. A new wording asks you again.
