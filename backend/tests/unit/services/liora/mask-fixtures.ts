/**
 * Dummy sentences for the Halo Sense mask.
 * Pattern cases must match. Free-text cases have no cue and no patient-list hit.
 * Names here are invented.
 */

export const MASK_NOW = new Date(Date.UTC(2026, 10, 25));

export interface MaskFixture {
  id: string;
  kind: 'pattern' | 'free';
  text: string;
  expected: string;
  doctorCity?: string;
  patientNames?: readonly string[];
}

export const MASK_FIXTURES: readonly MaskFixture[] = [
  {
    id: 'accept-riya',
    kind: 'pattern',
    doctorCity: 'Pune',
    text: 'Riya Sharma, 34F from Kothrud, came on 12 Nov with PCOS, call 98765 43210',
    expected: 'Patient A, 34F, came 13 days ago with PCOS',
  },
  {
    id: 'mr-rahul',
    kind: 'pattern',
    text: 'Mr Rahul Verma has had diabetes for 5 years',
    expected: 'Patient A has had diabetes for 5 years',
  },
  {
    id: 'mrs-hba1c',
    kind: 'pattern',
    text: 'Mrs Anita Desai, 62F, HbA1c is 8.2',
    expected: 'Patient A, 62F, HbA1c is 8.2',
  },
  {
    id: 'smt',
    kind: 'pattern',
    text: 'Smt Lakshmi came with knee pain',
    expected: 'Patient A came with knee pain',
  },
  {
    id: 'shri-ji',
    kind: 'pattern',
    text: 'Shri Mohan Lal ji needs a refill',
    expected: 'Patient A needs a refill',
  },
  {
    id: 'dr-child',
    kind: 'pattern',
    text: 'Dr Neha Kapoor saw a 6-year-old boy with fever',
    expected: 'Patient A saw a 6-year-old boy with fever',
  },
  {
    id: 'named-riya',
    kind: 'pattern',
    text: 'my patient named riya asked about PCOS',
    expected: 'Patient A asked about PCOS',
  },
  {
    id: 'patient-priya',
    kind: 'pattern',
    text: 'patient Priya has migraine',
    expected: 'Patient A has migraine',
  },
  {
    id: 'pt-named',
    kind: 'pattern',
    text: 'pt named Arjun, 28M, cough for 2 weeks',
    expected: 'Patient A, 28M, cough for 2 weeks',
  },
  {
    id: 'rahul-ji',
    kind: 'pattern',
    text: 'Rahul ji bp high hai',
    expected: 'Patient A bp high hai',
  },
  {
    id: 'phone-sentence',
    kind: 'pattern',
    text: 'Call her on 9876543210 about the report',
    expected: 'Call her about the report',
  },
  {
    id: 'email',
    kind: 'pattern',
    text: 'Email riya.sharma@clinic.test the diet plan',
    expected: 'Email the diet plan',
  },
  {
    id: 'address',
    kind: 'pattern',
    text: 'She lives at house 14, Lane 3, Kothrud',
    expected: 'She lives',
  },
  {
    id: 'pincode',
    kind: 'pattern',
    text: "Pincode 411038, please don't share",
    expected: "please don't share",
  },
  {
    id: 'dmy',
    kind: 'pattern',
    text: 'Came on 12/11/2026 with chest pain',
    expected: 'Came 13 days ago with chest pain',
  },
  {
    id: 'iso-date',
    kind: 'pattern',
    text: 'Visit was 2025-01-03 for thyroid',
    expected: 'Visit was in January 2025 for thyroid',
  },
  {
    id: 'aadhaar',
    kind: 'pattern',
    text: 'Aadhaar 1234 5678 9012 is on the file',
    expected: 'is on the file',
  },
  {
    id: 'abha',
    kind: 'pattern',
    text: 'ABHA 91-1234-5678-9012 noted',
    expected: 'noted',
  },
  {
    id: 'pan',
    kind: 'pattern',
    text: 'PAN ABCDE1234F is for billing',
    expected: 'is for billing',
  },
  {
    id: 'uhid',
    kind: 'pattern',
    text: 'UHID KEM-2291 is the old file',
    expected: 'is the old file',
  },
  {
    id: 'handle',
    kind: 'pattern',
    text: 'Posted from @riyasharma about the camp',
    expected: 'Posted from about the camp',
  },
  {
    id: 'link',
    kind: 'pattern',
    text: 'See https://clinic.test/riya-report for the scan',
    expected: 'See for the scan',
  },
  {
    id: 'keep-city',
    kind: 'pattern',
    doctorCity: 'Pune',
    text: '34F with PCOS for 2 years, lives in Pune',
    expected: '34F with PCOS for 2 years, lives in Pune',
  },
  {
    id: 'keep-child',
    kind: 'pattern',
    text: 'a 6-year-old boy with ear pain for 3 days',
    expected: 'a 6-year-old boy with ear pain for 3 days',
  },
  {
    id: 'keep-test',
    kind: 'pattern',
    text: 'HbA1c 7.1, fasting sugar high, no name here',
    expected: 'HbA1c 7.1, fasting sugar high, no name here',
  },
  {
    id: 'possessive',
    kind: 'pattern',
    text: "Riya Sharma's mother has diabetes",
    expected: "Patient A's mother has diabetes",
  },
  {
    id: 'relation',
    kind: 'pattern',
    text: 'her father has hypertension',
    expected: 'her father has hypertension',
  },
  {
    id: 'same-person',
    kind: 'pattern',
    text: 'Riya Sharma came yesterday. Riya said the pain is less.',
    expected: 'Patient A came yesterday. Patient A said the pain is less.',
  },
  {
    id: 'two-people',
    kind: 'pattern',
    text: 'Rahul Verma and Anita Desai both have fever',
    expected: 'Patient A and Patient B both have fever',
  },
  {
    id: 'mera-patient',
    kind: 'pattern',
    text: 'mera patient Rahul ko sugar badh gaya hai',
    expected: 'Patient A ko sugar badh gaya hai',
  },
  {
    id: 'mrs-ji-hinglish',
    kind: 'pattern',
    text: 'Mrs Sharma ji aayi thi 2 din pehle, BP high',
    expected: 'Patient A aayi thi 2 din pehle, BP high',
  },
  {
    id: 'date-ko',
    kind: 'pattern',
    text: '12 Nov ko Priya ka checkup tha, 29F',
    expected: '13 days ago Patient A ka checkup tha, 29F',
  },
  {
    id: 'file-no',
    kind: 'pattern',
    text: 'Bring file no 88 tomorrow',
    expected: 'Bring tomorrow',
  },
  {
    id: 'whatsapp',
    kind: 'pattern',
    text: 'Message Whatsapp 98765-43210 tonight',
    expected: 'Message tonight',
  },
  {
    id: 'area-city',
    kind: 'pattern',
    doctorCity: 'Pune',
    text: 'She stays in Baner, Pune',
    expected: 'She stays, Pune',
  },
  {
    id: 'visit-october',
    kind: 'pattern',
    text: 'Visit number V-102 came on 3rd October',
    expected: 'came 53 days ago',
  },
  {
    id: 'instagram',
    kind: 'pattern',
    text: 'Instagram handle is @healthwithriya',
    expected: 'Instagram handle is',
  },
  {
    id: 'naam-hai',
    kind: 'pattern',
    text: 'naam hai pooja',
    expected: 'Patient A',
  },
  {
    id: 'list-kavita',
    kind: 'pattern',
    patientNames: ['Kavita'],
    text: "kavita's sugar is high",
    expected: "Patient A's sugar is high",
  },
  {
    id: 'www',
    kind: 'pattern',
    text: 'Form is at www.clinic.test/forms/riya',
    expected: 'Form is',
  },
  {
    id: 'age-comma',
    kind: 'pattern',
    text: 'Riya, 34F, has PCOS',
    expected: 'Patient A, 34F, has PCOS',
  },
  {
    id: 'written-old',
    kind: 'pattern',
    text: 'Seen on 12th of November 2024 for asthma',
    expected: 'Seen in November 2024 for asthma',
  },
  {
    id: 'plus-91',
    kind: 'pattern',
    text: 'Ring +91 98765 43210 if the sugar stays high',
    expected: 'Ring if the sugar stays high',
  },
  {
    id: 'relation-name',
    kind: 'pattern',
    text: 'her mother Anita has thyroid',
    expected: 'her mother has thyroid',
  },
  {
    id: 'son-possessive',
    kind: 'pattern',
    text: "Anita's son has a cough for 4 days",
    expected: "Patient A's son has a cough for 4 days",
  },
  {
    id: 'free-lower',
    kind: 'free',
    text: 'riya came with fever for 2 days',
    expected: 'Patient A came with fever for 2 days',
  },
  {
    id: 'free-asha',
    kind: 'free',
    text: 'asha ko cough hai',
    expected: 'Patient A ko cough hai',
  },
  {
    id: 'free-sunny',
    kind: 'free',
    text: 'saw sunny yesterday for a rash',
    expected: 'saw Patient A yesterday for a rash',
  },
  {
    id: 'free-neha',
    kind: 'free',
    text: 'neha ke bete ko fever hai',
    expected: 'Patient A ke bete ko fever hai',
  },
  {
    id: 'free-amit',
    kind: 'free',
    text: 'amit ko sugar hai since 4 days',
    expected: 'Patient A ko sugar hai since 4 days',
  },
  {
    id: 'free-two-lower',
    kind: 'free',
    text: 'riya sharma has pcos for 2 years',
    expected: 'Patient A has pcos for 2 years',
  },
  {
    id: 'free-child',
    kind: 'free',
    text: 'the child riya, 4F, has a rash',
    expected: 'the child Patient A, 4F, has a rash',
  },
  {
    id: 'free-lobby',
    kind: 'free',
    text: 'pooja waited in the lobby',
    expected: 'Patient A waited in the lobby',
  },
  {
    id: 'free-rose',
    kind: 'free',
    text: 'rose is 40F with anemia',
    expected: 'Patient A is 40F with anemia',
  },
  {
    id: 'free-vikram',
    kind: 'free',
    text: 'bhai kehta hai ki vikram ko dengue hai',
    expected: 'bhai kehta hai ki Patient A ko dengue hai',
  },
];
