/**
 * Consult voice capture — the patient and guest texts (browser-recording
 * bvr-11 §3.7, wording from bvr-02).
 *
 * One file holds every patient-facing text and its version. The version is
 * sent with the patient's answer, and must equal the server's
 * `CONSULT_VOICE_NOTICE_VERSION`; a changed text gets a new date on both
 * sides, and patients are asked again (`docs/Legal/README.md`).
 *
 * STATUS: owner-approved drafts with the owner's final read still open
 * (bvr-02, 6 Dec 2026). The Hindi is a first draft. A lawyer may change any
 * of it. Recording stays off for real doctors until then (BR-15).
 */

export const VOICE_NOTICE_VERSION = "2026-12-06";

export type VoiceNoticeLang = "en" | "hi";

export interface VoiceQuestionCopy {
  title: string;
  body: string;
  guardian: string;
  yes: string;
  no: string;
}

export const VOICE_BOOKING_NOTICE: Record<VoiceNoticeLang, string> = {
  en: "Your doctor may ask to save the voice of your consult as part of your medical record. You will be asked before the consult starts, and you can say no.",
  hi: "आपके डॉक्टर इस मुलाकात की आवाज़ आपके मेडिकल रिकॉर्ड के हिस्से के रूप में सेव करने की अनुमति माँग सकते हैं। मुलाकात शुरू होने से पहले आपसे पूछा जाएगा, और आप मना कर सकते हैं।",
};

export const VOICE_QUESTION: Record<VoiceNoticeLang, VoiceQuestionCopy> = {
  en: {
    title: "Allow the doctor to save the voice of this consult?",
    body: "If you say yes, your doctor may keep the voice of this consult as part of your medical record. No video is saved. You can pause the recording during the call. If your doctor does not keep it, it is deleted within 24 hours. If it is kept, you can listen to it for 90 days, and you are told whenever the clinic plays it. If you say no, your consult goes ahead as normal and nothing is saved.",
    guardian: "For a child, a parent or guardian answers.",
    yes: "Yes, allow",
    no: "No",
  },
  hi: {
    title: "क्या डॉक्टर इस कंसल्ट की आवाज़ सेव कर सकते हैं?",
    body: "अगर आप हाँ कहते हैं, तो आपके डॉक्टर इस कंसल्ट की आवाज़ आपके मेडिकल रिकॉर्ड के हिस्से के रूप में रख सकते हैं। वीडियो सेव नहीं होता। कॉल के दौरान आप रिकॉर्डिंग रोक सकते हैं। अगर डॉक्टर इसे नहीं रखते, तो यह 24 घंटे के भीतर हटा दी जाती है। अगर यह रखी जाती है, तो आप इसे 90 दिन तक सुन सकते हैं, और जब भी क्लिनिक इसे चलाता है, आपको बताया जाता है। अगर आप मना करते हैं, तो मुलाकात फिर भी होगी और कुछ भी सेव नहीं होगा।",
    guardian: "बच्चे के लिए माता-पिता या अभिभावक जवाब दें।",
    yes: "हाँ, अनुमति है",
    no: "नहीं",
  },
};

export const VOICE_GUEST_NOTICE: Record<VoiceNoticeLang, string> = {
  en: "The voice of this call may be saved as part of the patient's medical record. By joining, you agree to that.",
  hi: "इस कॉल की आवाज़ मरीज़ के मेडिकल रिकॉर्ड के हिस्से के रूप में सेव की जा सकती है। कॉल में शामिल होकर आप इसके लिए सहमति देते हैं।",
};

/**
 * Short status lines around the question and during the call. Not part of
 * the bvr-02 wording; English only until the owner reads a Hindi version.
 */
export const VOICE_STATUS_COPY = {
  answeredYes: "You allowed the doctor to save the voice of this consult.",
  answeredNo: "You said no. Nothing from this consult will be saved.",
  withdrawn: "You said no during the consult. Nothing from this consult will be kept.",
  changeBeforeStart: "You can change this until the consult starts.",
  changeToNo: "Stop saving my voice",
  saving: "Voice is being saved",
  notSaving: "Voice is not being saved",
  paused: "Voice saving is paused",
  error: "Could not save your answer. Please try again.",
  guardianLabel: "I am answering for a child, as a parent or guardian",
} as const;
