# Clinical AI — patient notice

> **Pending, 6 Dec 2026 (`bvr-19`):** a draft change waits for the owner, to apply with the Phase 1 deploy that turns transcription off. Not applied. See [bvr-19 drafts](../../Work/Daily-plans/December%202026/06-12-2026/browser-recording/p3-replay/Tasks/bvr-19-drafts-for-owner.md) §A2.

The owner approved these sentences on 28 Nov 2026. A lawyer has not reviewed them.

- Version: `2026-11-26`
- Who sees it: the patient, on the visit join, a link, or a QR code
- Languages: English and Hindi
- App source: `backend/src/services/chart-ai/notice.ts`
- Menu: `frontend/components/clinical-ai/ClinicalAiJoinNotice.tsx`

Changing a sentence here does not change the app until `notice.ts` changes and the version date moves. Patients who already agreed are asked again.

## What is sent

- English: The words your doctor types or dictates about this visit. Names, phone numbers, and email addresses the mask recognises are hidden first.
- Hindi: इस मुलाकात के बारे में आपके डॉक्टर के लिखे या बोले शब्द। जो नाम, फ़ोन नंबर और ईमेल पहचान में आते हैं, वे पहले छिपा दिए जाते हैं।

## Why

- English: To fill the visit note from your doctor’s own words. It does not choose your diagnosis, medicine, or dose.
- Hindi: विज़िट नोट आपके डॉक्टर के अपने शब्दों से भरने के लिए। यह निदान, दवा या खुराक नहीं चुनता।

## Who receives it

- English: OpenAI receives those words for that request. Groq may receive consult audio for a transcript. The browser’s speech service may receive dictation audio.
- Hindi: वे शब्द उस अनुरोध के लिए OpenAI को जाते हैं। कंसल्ट की आवाज़ Groq को जा सकती है। डिक्टेशन की आवाज़ ब्राउज़र की स्पीच सेवा को जा सकती है।

## How long it is kept

- English: Zero data retention is not confirmed. OpenAI’s API is not used to train models by default. Abuse logs may be kept.
- Hindi: शून्य डेटा प्रतिधारण की पुष्टि नहीं हुई है। OpenAI का एपीआई डिफ़ॉल्ट रूप से मॉडल प्रशिक्षण में नहीं चलता। दुरुपयोग के लॉग रखे जा सकते हैं।

## Saying no

- English: You can say no. The visit still goes ahead.
- Hindi: आप मना कर सकते हैं। मुलाकात फिर भी होगी।

## Withdrawing later

- English: You can withdraw later. Future clinical AI stops. Notes your doctor already wrote stay in the record.
- Hindi: आप बाद में सहमति वापस ले सकते हैं। आगे की क्लिनिकल एआई रुक जाती है। डॉक्टर के लिखे नोट रिकॉर्ड में रहते हैं।

## Who decides

- English: Your doctor remains responsible for the note and for clinical decisions.
- Hindi: नोट और इलाज के फ़ैसले आपके डॉक्टर की ज़िम्मेदारी हैं।
