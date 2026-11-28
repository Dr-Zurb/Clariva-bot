/**
 * Patient notice. Versions live here, on the server.
 * English and Hindi only, set by the owner on 28 Nov 2026.
 * The owner approved these sentences the same day.
 * A lawyer has not reviewed them. The reading copy is docs/Legal/shown/clinical-ai-patient-notice.md.
 * Change the version if the sentences change.
 */

export const CLINICAL_AI_NOTICE_VERSION = '2026-11-26';

export const CLINICAL_AI_NOTICE_APPROVAL = 'owner_approved' as const;

export interface ClinicalAiNoticeItem {
  id: string;
  en: string;
  hi: string;
}

export const CLINICAL_AI_NOTICE_ITEMS: readonly ClinicalAiNoticeItem[] = [
  {
    id: 'what',
    en: 'The words your doctor types or dictates about this visit. Names, phone numbers, and email addresses the mask recognises are hidden first.',
    hi: 'इस मुलाकात के बारे में आपके डॉक्टर के लिखे या बोले शब्द। जो नाम, फ़ोन नंबर और ईमेल पहचान में आते हैं, वे पहले छिपा दिए जाते हैं।',
  },
  {
    id: 'why',
    en: 'To fill the visit note from your doctor’s own words. It does not choose your diagnosis, medicine, or dose.',
    hi: 'विज़िट नोट आपके डॉक्टर के अपने शब्दों से भरने के लिए। यह निदान, दवा या खुराक नहीं चुनता।',
  },
  {
    id: 'who',
    en: 'OpenAI receives those words for that request. Groq may receive consult audio for a transcript. The browser’s speech service may receive dictation audio.',
    hi: 'वे शब्द उस अनुरोध के लिए OpenAI को जाते हैं। कंसल्ट की आवाज़ Groq को जा सकती है। डिक्टेशन की आवाज़ ब्राउज़र की स्पीच सेवा को जा सकती है।',
  },
  {
    id: 'retention',
    en: 'Zero data retention is not confirmed. OpenAI’s API is not used to train models by default. Abuse logs may be kept.',
    hi: 'शून्य डेटा प्रतिधारण की पुष्टि नहीं हुई है। OpenAI का एपीआई डिफ़ॉल्ट रूप से मॉडल प्रशिक्षण में नहीं चलता। दुरुपयोग के लॉग रखे जा सकते हैं।',
  },
  {
    id: 'choice',
    en: 'You can say no. The visit still goes ahead.',
    hi: 'आप मना कर सकते हैं। मुलाकात फिर भी होगी।',
  },
  {
    id: 'withdrawal',
    en: 'You can withdraw later. Future clinical AI stops. Notes your doctor already wrote stay in the record.',
    hi: 'आप बाद में सहमति वापस ले सकते हैं। आगे की क्लिनिकल एआई रुक जाती है। डॉक्टर के लिखे नोट रिकॉर्ड में रहते हैं।',
  },
  {
    id: 'responsibility',
    en: 'Your doctor remains responsible for the note and for clinical decisions.',
    hi: 'नोट और इलाज के फ़ैसले आपके डॉक्टर की ज़िम्मेदारी हैं।',
  },
];
