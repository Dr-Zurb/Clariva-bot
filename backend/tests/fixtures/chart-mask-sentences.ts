/**
 * Dictation-style chart lines for the parser mask (cai-46).
 * Names are dummy. Drugs, tests, and complaint words must survive.
 */

export interface ChartMaskSentence {
  id: string;
  text: string;
  /** Dummy identity that must not reach the model. */
  hide: string[];
  /** Clinical words that must still reach the model. */
  keep: string[];
}

export const CHART_MASK_SENTENCES: readonly ChartMaskSentence[] = [
  {
    id: 'priya-fever',
    text: 'Priya Sharma has fever 3 days with body ache',
    hide: ['Priya Sharma', 'Priya', 'Sharma'],
    keep: ['fever', '3 days', 'body ache'],
  },
  {
    id: 'rahul-crocin',
    text: 'Rahul ko bukhar hai, Crocin 650 SOS',
    hide: ['Rahul'],
    keep: ['bukhar', 'Crocin', '650', 'SOS'],
  },
  {
    id: 'ananya-metformin',
    text: 'Give Ananya metformin 500 BD and Pan 40',
    hide: ['Ananya'],
    keep: ['metformin', '500', 'BD', 'Pan', '40'],
  },
  {
    id: 'mehul-cbc',
    text: 'Mehul, CBC and dengue NS1',
    hide: ['Mehul'],
    keep: ['CBC', 'dengue', 'NS1'],
  },
  {
    id: 'sana-motions',
    text: 'Sana has loose motions, give ORS and Electral',
    hide: ['Sana'],
    keep: ['loose motions', 'ORS', 'Electral'],
  },
  {
    id: 'kabir-montair',
    text: 'Patient named Kabir, cough 1 week, Montair LC',
    hide: ['Kabir'],
    keep: ['cough', 'Montair', 'LC'],
  },
  {
    id: 'neha-glycomet',
    text: 'Neha ki sugar, Glycomet GP 1 OD',
    hide: ['Neha'],
    keep: ['sugar', 'Glycomet', 'GP', 'OD'],
  },
  {
    id: 'arjun-chest',
    text: 'Arjun came with chest pain, Ecosprin 75',
    hide: ['Arjun'],
    keep: ['chest pain', 'Ecosprin', '75'],
  },
  {
    id: 'fatima-augmentin',
    text: 'Fatima, Augmentin Duo 625 TDS for 5 days',
    hide: ['Fatima'],
    keep: ['Augmentin Duo', '625', 'TDS'],
  },
  {
    id: 'imran-pantop',
    text: 'Mr Imran has acidity, Pantop 40 OD',
    hide: ['Imran'],
    keep: ['acidity', 'Pantop', '40', 'OD'],
  },
  {
    id: 'kavita-dolo',
    text: 'Kavita Sharma 34 F, headache, Dolo 650',
    hide: ['Kavita Sharma', 'Kavita', 'Sharma'],
    keep: ['34', 'headache', 'Dolo', '650'],
  },
  {
    id: 'rohan-calpol',
    text: 'Rohan ko sir dard, Calpol 250',
    hide: ['Rohan'],
    keep: ['sir dard', 'Calpol', '250'],
  },
  {
    id: 'aisha-phone',
    text: 'call Aisha on 9876543210 for CBC',
    hide: ['Aisha', '9876543210'],
    keep: ['CBC'],
  },
  {
    id: 'pooja-email',
    text: 'Pooja email pooja@example.com, TSH and HbA1c',
    hide: ['Pooja', 'pooja@example.com'],
    keep: ['TSH', 'HbA1c'],
  },
  {
    id: 'sunita-foracort',
    text: "Dr Vikram's patient Sunita has asthma, Foracort",
    hide: ['Vikram', 'Sunita'],
    keep: ['asthma', 'Foracort'],
  },
  {
    id: 'amit-emeset',
    text: 'Amit ji, vomiting, Emeset 4 mg',
    hide: ['Amit'],
    keep: ['vomiting', 'Emeset', 'mg'],
  },
  {
    id: 'deepa-nitro',
    text: 'Deepa has burning micturition, Nitrofurantoin 100',
    hide: ['Deepa'],
    keep: ['burning micturition', 'Nitrofurantoin', '100'],
  },
  {
    id: 'karan-azi',
    text: 'Karan, review in 3 days, Azithromycin 500 OD',
    hide: ['Karan'],
    keep: ['3 days', 'Azithromycin', '500', 'OD'],
  },
  {
    id: 'lakshmi-ascoril',
    text: 'Lakshmi ko khansi, Ascoril and Levolin',
    hide: ['Lakshmi'],
    keep: ['khansi', 'Ascoril', 'Levolin'],
  },
  {
    id: 'ravi-telma',
    text: 'patient Ravi, BP high, Telma 40',
    hide: ['Ravi'],
    keep: ['Telma', '40'],
  },
  {
    id: 'meera-cyclopam',
    text: 'Meera ko 2 din se pet dard, Cyclopam SOS',
    hide: ['Meera'],
    keep: ['pet dard', 'Cyclopam', 'SOS'],
  },
  {
    id: 'farhan-cetirizine',
    text: 'Farhan has itching, Cetirizine 10 HS',
    hide: ['Farhan'],
    keep: ['itching', 'Cetirizine', 'HS'],
  },
  {
    id: 'nisha-usg',
    text: 'Nisha, USG abdomen and LFT',
    hide: ['Nisha'],
    keep: ['USG', 'abdomen', 'LFT'],
  },
  {
    id: 'omar-malaria',
    text: 'Omar ko malaria, CBC and smear',
    hide: ['Omar'],
    keep: ['malaria', 'CBC', 'smear'],
  },
  {
    id: 'tara-pcos',
    text: 'Tara has PCOS, no new medicine',
    hide: ['Tara'],
    keep: ['PCOS'],
  },
  {
    id: 'yusuf-calpol',
    text: 'Yusuf, 6 years, fever, Calpol syrup 5 ml',
    hide: ['Yusuf'],
    keep: ['6 years', 'fever', 'Calpol', 'syrup', 'ml'],
  },
  {
    id: 'geeta-thyronorm',
    text: 'Geeta, follow up, Thyronorm 50 mcg',
    hide: ['Geeta'],
    keep: ['Thyronorm', '50', 'mcg'],
  },
  {
    id: 'zara-metformin',
    text: "Zara's husband has diabetes, Metformin 500",
    hide: ['Zara'],
    keep: ['diabetes', 'Metformin', '500'],
  },
  {
    id: 'dev-betadine',
    text: 'pt named Dev, sore throat, Betadine gargle',
    hide: ['Dev'],
    keep: ['sore throat', 'Betadine', 'gargle'],
  },
  {
    id: 'anjali-folic',
    text: 'Anjali 28 F pregnant, folic acid, no Crocin',
    hide: ['Anjali'],
    keep: ['pregnant', 'folic', 'Crocin'],
  },
];
