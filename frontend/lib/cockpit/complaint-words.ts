/**
 * Word lists for reading a typed complaint (English, Hindi in English letters,
 * Hindi in its own letters, and the short forms doctors use).
 *
 * Nothing here is ever shown. `complaint-meaning.ts` uses these lists to work
 * out which "More details" form a title needs, while the title itself stays
 * exactly as typed.
 *
 * How to read a row: `["stomach", /pe+t/, /tummy/]` means "pet", "peet" and
 * "tummy" are all read as "stomach". In a pattern, one space stands for any
 * gap, and a pattern only matches whole words.
 *
 * Two rules for adding a row:
 *  - It must mean the SAME thing. "uti" is not "burning urination": the app
 *    would then fill in a symptom nobody typed.
 *  - Order matters. Longer, more exact phrases come before the single words
 *    inside them ("pet me jalan" before "pet").
 */

export type WordRow = readonly [english: string, ...typed: RegExp[]];

/** Letters and digits a word can contain (English + Devanagari). */
const WORD_CHAR = "a-z0-9\\u0900-\\u097F";

/** Body parts that make a lone "l" or "r" mean left or right. */
const LIMB =
  "(?:haath|hath|hand|arm|forearm|pair|per|paon|leg|foot|feet|taang|tang|ghutn\\w*|knee|kandh\\w*|shoulder|taraf|side|sided|ear|eye|kaan|aankh|hip|baazu|limbs?|thigh|calf|ankle|elbow|wrist|heel|toe|finger|thumb|loin|flank|breast|testis|chest)";

function oneRowPattern(typed: readonly RegExp[]): RegExp {
  const body = typed
    .map((pattern) =>
      pattern.source
        .replace(/@limb/g, LIMB)
        .replace(/ \?/g, "\\s*")
        .replace(/ /g, "\\s+"),
    )
    .join("|");
  return new RegExp(`(^|[^${WORD_CHAR}])(?:${body})(?![${WORD_CHAR}])`, "gi");
}

export type CompiledRow = readonly [english: string, pattern: RegExp];

export function compileWordRows(rows: readonly WordRow[]): CompiledRow[] {
  return rows.map(([english, ...typed]) => [english, oneRowPattern(typed)]);
}

/** Replace every typed phrase with its English reading, row by row. */
export function readWithRows(text: string, rows: readonly CompiledRow[]): string {
  let out = text;
  for (const [english, pattern] of rows) {
    out = out.replace(pattern, (_match, edge: string) => `${edge}${english}`);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Hindi letters → the same word in English letters
// ---------------------------------------------------------------------------

/** Written without the dots and half-moons people often leave out (see below). */
// prettier-ignore
const HINDI_WORDS = `
पेट pet|दर्द dard|में me|मे me|मैं me|बुखार bukhar|खांसी khansi|खासी khansi|सिर sir|सर sar
उल्टी ulti|उलटी ulti|उल्टियां ultiyan|दस्त dast|पतले patle|पतला patle|चक्कर chakkar|कमजोरी kamzori
कमर kamar|पीठ peeth|घुटने ghutne|घुटनों ghutno|घुटना ghutna|पैर pair|पैरों pairo|पांव paon
टांग taang|टांगों taango|जांघ jaangh|पिंडली pindli|एडी edi|टखने takhne|तलवे talwe|कूल्हे kulhe
हाथ haath|हाथों haatho|बाजू baaju|कोहनी kohni|कलाई kalai|उंगली ungli|कंधे kandhe|कंधा kandha|गर्दन gardan
जोडों jodo|हड्डी haddi|सीने seene|सीना seena|छाती chhati|बदन badan|शरीर sharir|चेहरे chehre|त्वचा twacha
जलन jalan|सूजन sujan|खुजली khujli|दाने daane|फुंसी phunsi|फोडा phoda|दाद daad|गांठ gaanth|घाव ghaav
जुकाम jukam|नजला nazla|सर्दी sardi|ठंड thand|कंपकंपी kapkapi|गला gala|गले gale|खराश kharash|खराब kharab
आंख aankh|आंखों aankho|आंखें aankhe|कान kaan|नाक naak|दांत daant|मुंह muh|जीभ jeebh|छाले chhale
पेशाब peshab|लैट्रिन latrine|पोट्टी potty|साफ saaf|कब्ज kabz|गैस gas|एसिडिटी acidity|मरोड marod|ऐंठन ainthan
सांस saans|फूलना phoolna|फूलती phoolti|फूल phool|दम dam|धडकन dhadkan|बलगम balgam|सूखी sukhi
बायें baye|बाएं baye|बायां baya|बाईं baayi|दायें daye|दाएं daye|दायां daya|दाईं daayi|दाहिने dahine
उल्टे ulte|सीधे seedhe|तरफ taraf|दोनों dono|ऊपर upar|नीचे neeche
खून khoon|पानी paani|बाल baal|चोट chot|गिर gir|कट kat|जल jal|मोच moch|कुत्ते kutte|काटा kaata|सुन्न sunn|झुनझुनी jhunjhuni
बेहोश behosh|बेहोशी behoshi|दौरे daure|दौरा daura|मिर्गी mirgi|नींद neend|भूख bhookh|वजन wajan
घबराहट ghabrahat|बेचैनी bechaini|चिंता chinta|थकान thakan|पसीना paseena|हिचकी hichki|पीलिया piliya
मासिक masik|माहवारी mahwari|सफेद safed|धुंधला dhundhla|सुनाई sunai|आवाज awaz|बंद band|बहना behna|बैठ baith
तेज tez|हल्का halka|हल्की halki|बहुत bahut|अचानक achanak|लगातार lagatar|कभी kabhi|बार baar|धीरे dheere
रात raat|सुबह subah|खाने khane|बाद baad|चलने chalne|कम kam|ज्यादा zyada|ठीक theek|साथ saath|लाल laal
को ko|और aur|है hai|हैं hain|हो ho|नहीं nahi|नही nahi|से se|का ka|की ki|के ke|पर par|ने ne
लेने lene|तकलीफ taklif|दिक्कत dikkat|आना aana|आती aati|आता aata|होना hona|रहा raha|रही rahi|लगना lagna|लगती lagti|लग lag|गया gaya|गयी gayi|गई gayi|जाना jaana
`;

/** "ज़ुकाम" and "जुकाम", "खाँसी" and "खांसी" are the same word. */
function withoutSmallMarks(word: string): string {
  return word.normalize("NFC").replace(/\u093C/g, "").replace(/\u0901/g, "\u0902");
}

const HINDI_IN_ENGLISH_LETTERS = new Map(
  HINDI_WORDS.trim()
    .split(/[|\n]/)
    .map((pair) => {
      const [hindi = "", english = ""] = pair.split(" ");
      return [withoutSmallMarks(hindi), english] as const;
    }),
);

const HINDI_LETTERS_RE = /[\u0900-\u097F]+/g;

export function hindiInEnglishLetters(text: string): string {
  return text.replace(
    HINDI_LETTERS_RE,
    (word) => HINDI_IN_ENGLISH_LETTERS.get(withoutSmallMarks(word)) ?? word,
  );
}

// ---------------------------------------------------------------------------
// Left, right, both
// ---------------------------------------------------------------------------

/** Words that look like a side but are not one. Must run before SIDE_ROWS. */
const NOT_A_SIDE_ROWS: readonly WordRow[] = [
  ["stopped", /left(?= (?:\w+ )?(?:medicines?|medication|treatment|tablets?|insulin|job|work|school|home|hospital|smoking|alcohol|eating|it)(?![a-z]))/],
  ["just", /right(?= (?:now|after|before|since|from|away)(?![a-z]))/],
  ["fine", /all right/],
  ["person", /(?:left|right) ?-? ?handed/],
  ["two", /both(?= (?:parents?|times?|cough|fever|meals?)(?![a-z]))/],
];

const SIDE_ROWS: readonly WordRow[] = [
  ["both", /b ?\/ ?l/, /bl(?= @limb)/, /bilat\w*/, /dono/, /donon/],
  ["left", /lt\.?/, /l(?= @limb)/, /\(l\)/, /ult[aei](?= @limb)/, /baa?y[aei]n?/, /bae?in/],
  ["right", /rt\.?/, /r(?= @limb)/, /\(r\)/, /seedh[aei](?= @limb)/, /sidh[aei](?= @limb)/, /daa?y[aei]n?/, /dae?in/, /dahin[aei]/],
  ["both side", /both ?(?:the )?-? ?(?:sides?|sided|taraf)(?: of)?/],
  ["left side", /left ?-? ?(?:side|sided|taraf)(?: of)?/],
  ["right side", /right ?-? ?(?:side|sided|taraf)(?: of)?/],
];

// ---------------------------------------------------------------------------
// Words that look like a complaint but are not that one
// ---------------------------------------------------------------------------

const LOOK_ALIKE_ROWS: readonly WordRow[] = [
  ["animal", /pet(?= (?:dog|cat|animal|rabbit|monkey|scan|ct)(?![a-z]))/],
  ["per", /per(?= (?:vagin\w*|rect\w*|day|week|hour|abdomen|month)(?![a-z]))/],
  ["coldness", /cold(?= (?:hands?|feet|foot|limbs?|extremit\w*|sweats?|sores?|haath|pair|sensation|water|drinks?)(?![a-z]))/, /feeling cold/],
  ["reckless", /rash(?= driving)/],
  ["reduced", /fall(?= in (?:vision|sight|eyesight|hearing|bp|sugar|hb|weight|appetite)(?![a-z]))/],
  ["lpg", /gas(?= (?:cylinder|leak|stove)(?![a-z]))/],
  ["able", /fit(?= (?:for|to|certificate)(?![a-z]))/],
  ["again", /(?:came|come|comes|coming|went|going|is|are) back(?: (?:from|with|to))?/],
  ["heartburn", /heart burn/],
  ["", /c ?\/ ?o/, /k ?\/ ?c ?\/ ?o/, /h ?\/ ?o/, /o ?\/ ?e/, /complain(?:s|ing|ts)?(?: of)?/, /history of/],
];

// ---------------------------------------------------------------------------
// Short forms and common English wordings
// ---------------------------------------------------------------------------

const ENGLISH_ROWS: readonly WordRow[] = [
  ["intermittent", /(?:that |which )?comes? (?:and|&) goes?/, /on (?:&|and|n)? ?off/, /on\/off/, /kabhi kabhi/, /kabhi kabha+r/],
  ["bleeding from back passage", /bleeding (?:p ?\/? ?r|per rectum|per rectal)/, /(?:p ?\/? ?r|per rectal) bleeding/, /bleeding (?:in|with|from) (?:stools?|motions?|anus|rectum)/],
  ["heavy periods", /(?:heavy|excess\w*|profuse) bleeding (?:during|in|with) (?:the )?(?:periods?|menses|menstruation)/, /(?:heavy|excess\w*) (?:menses|menstrual bleeding|menstruation)/],
  ["vaginal", /p ?\/? ?v/, /wdpv/, /per vagin\w*/],
  ["fever", /(?:high |raised )?temperature/, /temp(?= (?:9[89]|10\d)(?![0-9]))/, /hyperthermia/, /febrile/],
  ["nose", /nasal/],
  ["nosebleed", /nose ?-? ?bleed\w*/, /bleeding (?:from )?(?:the )?nose/, /epistaxis/],
  ["body ache", /body ?-? ?aches?/, /body ?pains?/],
  ["back pain", /back ?-? ?aches?/],
  ["stomach pain", /(?:stomach|tummy|belly) ?-? ?aches?/],
  ["right lower stomach pain", /r\.?i\.?f\.? pain/, /pain (?:in |over |at )?(?:the )?r\.?i\.?f\.?/],
  ["left lower stomach pain", /l\.?i\.?f\.? pain/, /pain (?:in |over |at )?(?:the )?l\.?i\.?f\.?/],
  ["lower stomach", /iliac (?:fossa|region)/, /supra ?-? ?pubic(?: region)?/],
  ["upper stomach", /hypochondri(?:um|ac)(?: region)?/],
  ["stomach", /(?:peri ?-? ?)?umbilic(?:us|al)(?: region)?/, /navel/, /nabhi/],
  ["flank", /loins?/],
  ["ear pain", /ear ?-? ?aches?/],
  ["headache", /head ?-? ?aches?/, /h ?\/ ?a/, /hedache/],
  ["toothache", /tooth ?-? ?aches?/, /(?:teeth|dental) pain/],
  ["loss of appetite", /(?:decreased|reduced|poor|less|low|no) appetite/, /appetite loss/, /not eating/, /loa/],
  ["dysuria", /pain(?:ful)? (?:while |on |during |in |with )?(?:passing )?(?:urine|urination|micturition)/],
  ["burning urination", /burning (?:micturition|mict\w*|urine)/, /burning (?:in|while|on|during|with) (?:passing )?(?:urine|urination|micturition)/, /bom/],
  ["urine infection", /uti/, /urinary (?:tract )?infection/],
  ["runny nose", /running nose/, /nose running/, /rhinorrh?o?ea/],
  ["excessive thirst", /(?:increased|excess\w*|more) thirst/],
  ["difficulty sleeping", /no sleep/, /sleep disturbed/, /not sleeping/, /can ?'? ?t sleep/, /unable to sleep/, /disturbed sleep/, /sleep disturbance/, /less sleep/, /lack of sleep/],
  ["shortness of breath", /sob/, /doe/, /breathless(?:ness)?/, /difficulty (?:in )?breathing/, /breathing difficulty/, /dyspn\w*/],
  ["lower back pain", /lbp/, /lba/, /low back (?:pain|ache)/],
  ["cold and cough", /urti/],
  ["seizures", /gtcs/],
  ["vomiting blood", /ha?ematemesis/],
  ["blood in urine", /ha?ematuria/],
  ["cough with blood", /ha?emoptysis/, /blood in (?:sputum|cough|phlegm)/],
  ["black stools", /(?:dark|tarry) stools?/, /mala?ena/],
  ["fainting", /blackouts?/, /passed out/],
  ["loose motions", /lm/, /loose ?motions?/],
  ["road traffic accident", /rta/],
  ["sputum", /expectoration/],
  ["blurred vision", /bov/, /blurring (?:of )?vision/, /blurry vision/],
  ["white discharge", /leucorrh?o?ea/, /leukorrh?o?ea/],
  ["constipation", /not passing (?:stools?|motions?)/, /no motions?/, /no stools?/, /hard stools?/],
  ["acidity", /(?:epigastric|stomach|abdominal) burning/, /burning (?:in |over )?(?:the )?(?:upper )?(?:stomach|epigastri\w*|abdomen)/],
  ["heartburn", /(?:retrosternal|chest) burning/, /burning (?:in |over )?(?:the )?chest/],
  ["epigastric", /epigastri\w*/],
  ["stomach", /abd\.?/, /abdo/, /abdomen/, /abdominal/, /tummy/, /belly/],
  ["foot", /feet/],
  ["swelling", /swollen/, /edema/, /oedema/],
  ["itching", /itchy/, /itchiness/],
  ["watering", /watery(?= eyes?(?![a-z]))/],
  ["sunburn", /sun ?burn\w*/],
  ["burn", /burnt/, /burned/, /scald\w*/],
  ["tremors", /shak(?:ing|y)(?: of)?/, /trembling(?: of)?/],
  ["weakness", /weak(?! (?:eye|vision|sight|pulse|teeth|tooth|bones?)\w*)/],
  ["excessive sweating", /(?:excess\w* |profuse )?sweating/],
  ["hairfall", /hair ?(?:fall|loss)/, /losing hair/],
  ["fall injury", /fall(?: injury)?/, /fallen/, /fell(?: down)?/, /slip(?:ped)?(?: and)? (?:fall|fell)/],
];

// ---------------------------------------------------------------------------
// Hindi in English letters
// ---------------------------------------------------------------------------

const HINDI_ROWS: readonly WordRow[] = [
  // Stomach and bowels
  ["loose stools", /patl[ei] dast/, /dast/, /patl[ei] (?:latrine|tatti|potty|motions?)/, /julab/, /pet chal (?:raha|rahe|gaya)/],
  ["constipation", /(?:motion|latrine|tatti|potty) (?:nahi|nai|nhi)(?: aa\w*| ho\w*)?/, /pet saa?f (?:nahi|nai|nhi)(?: ho\w*)?/, /[kq]ab[zj]/, /(?:latrine|tatti|potty|stool) sa[kh]+t/],
  ["blood in stool", /(?:latrine|tatti|potty|stool) (?:me(?:in)? |ke sa+th )khoon/],
  ["pain in back passage", /(?:latrine|tatti|potty) (?:me(?:in)? |karte (?:samay|waqt) )(?:dard|jalan)/],
  ["piles", /ba[wv]a+s[ie]+r/],
  ["jaundice", /p[ie]+l[ie]+ya/],
  ["hiccups", /hich?k[ie]\w*/],
  ["stomach upset", /pet kharab/],
  ["bloating", /pet ph?[ou]+l\w*/, /pet f[ou]+l\w*/, /afara/],
  ["acidity", /pet (?:me(?:in)? )?jalan/],
  ["heartburn", /(?:seen[ae]|chh?a+ti) (?:me(?:in)? )?jalan/],
  ["acid reflux", /khatt[ie] dakar\w*/],
  ["burping", /dakar\w*/],
  ["indigestion", /ha[zj]a?m (?:nahi|nai|nhi)(?: ho\w*)?/, /badha[zj]mi/],
  ["nausea", /j[ie]+ m[ai]t?c+h+a?l\w*/, /matli/, /ulti jaisa(?: lag\w*)?/],
  ["vomiting", /ultiya+n?/, /ult[iy]/, /ultee/],
  // Head
  ["dizziness", /s[ia]r ghum\w*/, /chakk?ar\w*/, /ghumer\w*/],
  ["fainting", /behosh\w*/],
  ["seizures", /mirgi/, /daur[ae]/, /jhatk[ae]/],
  ["one sided headache", /a+dh[ae] s[ia]r (?:me(?:in)? )?dard/],
  ["headache", /s[ia]r ?dard/, /s[ia]r pain/, /s[ia]r me(?:in)? dard/, /s[ia]r bha+ri/],
  // Urine
  ["burning urination", /(?:peshab|pesab|pishab|urine) (?:me(?:in)? |karte (?:samay|waqt) )?jalan/],
  ["dysuria", /(?:peshab|pesab|pishab|urine) (?:me(?:in)? |karte (?:samay|waqt) )dard/],
  ["frequent urination", /(?:peshab|pesab|pishab) ba+r ba+r/, /ba+r ba+r (?:peshab|pesab|pishab)/, /(?:peshab|pesab|pishab) [jz]ya+da/],
  ["blood in urine", /(?:peshab|pesab|pishab|urine) (?:me(?:in)? |ke sa+th )khoon/],
  ["decreased urination", /(?:peshab|pesab|pishab) (?:nahi|nai|nhi|kam)(?: aa\w*| ho\w*)?/],
  ["urine", /pe?i?sha?b\w*/, /pesab\w*/],
  // Periods
  ["white discharge", /safed pa+ni/],
  ["missed periods", /(?:mc|m\.c\.?|mahwari|periods?|masik|mahina|date) (?:nahi|nai|nhi)(?: aa\w*| ho\w*)?/],
  ["period pain", /(?:mc|m\.c\.?|mahwari|periods?|masik) (?:me(?:in)? |ka |ke )?dard/],
  ["heavy periods", /(?:mc|m\.c\.?|mahwari|periods?|masik) [jz]ya+da/, /(?:mc|mahwari|periods?|masik) me(?:in)? [jz]ya+da (?:khoon|bleeding)/],
  ["periods", /masik/, /mahwari/],
  // Chest and breathing
  ["shortness of breath", /sa+n?s (?:lene me(?:in)? \w+|ph?[ou]+l\w*|f[ou]+l\w*|chadh\w*|ruk\w*)/, /sa+n?s (?:me(?:in)?|ki) (?:dikkat|takl[ie]+f|problem|bimari)/, /dam (?:ghut|phool|fool)\w*/],
  ["chest tightness", /(?:chh?a+ti|seen[ae]) (?:me(?:in)? )?(?:bha+ri ?pan|jakdan|daba+[vw])/],
  ["palpitations", /dhadkan\w*/, /dil te[zj]/],
  ["cough with blood", /kha+n?si (?:me(?:in)?|ke sa+th) khoon/, /balgam me(?:in)? khoon/],
  ["dry cough", /su[kh]+[ia] kha+n?si/, /khushk kha+n?si/],
  ["cough with phlegm", /(?:balgam|kaf) (?:wali|ke sa+th) kha+n?si/, /kha+n?si (?:me(?:in)?|ke sa+th|with) balgam/, /balgam/],
  ["cough", /kha+n?s[ie]+/],
  // Cold, nose, throat
  ["cold", /[zj]uka+m/, /na[zj]la/, /sardi/],
  ["blocked nose", /na+k band/],
  ["nosebleed", /na+k se khoon/, /nakse+r/],
  ["runny nose", /na+k beh\w*/, /na+k se pa+ni/],
  ["sneezing", /chh?[ie]+nk\w*/],
  ["hoarse voice", /gala baith\w*/, /a+wa+[zj] baith\w*/],
  ["sore throat", /gala kharab/, /gal[ae] (?:me(?:in)? )?kha?ra+sh/, /kharash/],
  // Fever
  ["night cough", /raa?t (?:ko|me|mein) kha+n?s[ie]+/, /kha+n?s[ie]+ raa?t (?:ko|me|mein)/],
  ["continuous fever", /lagata+r (?:bukha+r|fever)/],
  ["repeated fever", /ba+r ba+r (?:bukha+r|fever)/, /bukha+r ba+r ba+r/],
  ["high fever", /te[zj] (?:bukha+r|fever)/],
  ["mild fever", /halk[ae] (?:bukha+r|fever)/],
  ["fever with chills", /(?:thand|kapkapi) (?:ke sa+th|se|lag ?kar) bukha+r/, /bukha+r (?:thand|kapkapi) (?:ke sa+th|se)/, /bukha+r ke sa+th (?:thand|kapkapi)/],
  ["fever", /bukha+r/, /buhkar/, /jwar/],
  ["hand tremors", /ha+th\w* (?:ka+m?n?p)\w*/],
  ["chills", /thand lag\w*/, /ka[mn]?pkapi/],
  ["tremors", /ka+[mn]?p(?:na|ne|ta|te|ti)/],
  // General
  ["difficulty sleeping", /ne+nd (?:nahi|nai|nhi|kam)(?: aa\w*)?/, /kam ne+nd/],
  ["loss of appetite", /bh[uo]+kh? (?:nahi|nai|nhi|kam)(?: lag\w*)?/, /kam bh[uo]+kh?/],
  ["weight loss", /(?:wajan|vajan|wazan|weight) (?:kam|ghat)\w*/],
  ["weight gain", /(?:wajan|vajan|wazan|weight) ba+dh?\w*/],
  ["weakness", /kam[zj]ori/],
  ["excessive thirst", /pya+s [jz]ya+da/, /[jz]ya+da pya+s/, /ba+r ba+r pya+s/],
  ["snoring", /kharra+te\w*/],
  ["tiredness", /thaka+n/, /thakawat/, /susti/],
  ["anxiety", /ghabra+h?a+t/, /dil ghabra\w*/, /be ?chaini/],
  ["stress", /tension(?! headache)/, /chinta/],
  ["excessive sweating", /pas+[ie]+na/],
  ["body ache", /badan (?:me(?:in)? )?dard/, /badan tut\w*/, /share+r (?:me(?:in)? )?dard/],
  ["swelling", /s[uo]+[jz]+an/, /sooj\w*/],
  ["tingling", /jh[ua]njh[ua]n\w*/],
  ["numbness", /sunn/, /sunn? ?pan/, /sun(?= (?:ho|pad|rah|reh)\w*)/],
  // Ears and eyes
  ["ear discharge", /ka+n (?:se (?:pa+ni|pus|mawad|pani)|beh\w*)/],
  ["ringing in ears", /ka+n\w* me(?:in)? (?:a+wa+[zj]|seeti|siti)\w*/],
  ["hearing loss", /kam sun\w*/, /suna+i (?:nahi|nai|nhi|kam)(?: de\w*)?/],
  ["blocked ear", /ka+n band/],
  ["red eye", /a+n?kh(?:e|o|on|en|ein)? la+l/, /la+l a+n?kh(?:e|o|on|en|ein)?/],
  ["itching in eyes", /a+n?kh\w* me(?:in)? khu[jz]li/],
  ["watering eye", /a+n?kh\w* se pa+ni/],
  ["blurred vision", /dhund[h]?l\w*/],
  ["reduced vision", /na[zj]ar (?:kam|dhundh)\w*/, /kam dikh\w*/],
  // Skin, mouth, hair
  ["bleeding gums", /masu[dr]h?[aeo]\w* se khoon/],
  ["dry mouth", /(?:muh|munh|mooh) su[kh]+\w*/],
  ["mouth ulcer", /(?:muh|munh|mooh|jee?bh) (?:me(?:in)?|ke|par) chh?a+le/, /muh pak\w*/],
  ["bad breath", /(?:muh|munh|mooh) se badbo?u/],
  ["hairfall", /ba+l (?:jhad|gir|tut)\w*/],
  ["ringworm", /daad/, /dad(?= (?:khujli|khaj)(?![a-z]))/],
  ["boil", /ph?od[ae]/, /fod[ae]/],
  ["acne", /muhase/, /muh?a+nse/, /keel muh\w*/],
  ["lump", /ga+n?th/],
  ["wound", /gha+v/, /[zj]akh?m/],
  ["rash", /da+ne/, /phunsi\w*/],
  ["itching", /khu[jz]l[ie]+/, /kh?a+rish/, /khaj/],
  // Injuries
  ["dog bite", /kutt[aei] (?:ne |ka )?ka+t\w*/],
  ["snake bite", /sa+n?p (?:ne |ka )?ka+t\w*/],
  ["insect bite", /(?:keed[aei]|machh?ar|bichh?u|madhumakhi) (?:ne |ka )?ka+t\w*/],
  ["animal bite", /(?:billi|bandar|chuh[ae]|cat|monkey|rat) (?:ne |ka )?ka+t\w*/],
  ["fracture", /haddi (?:tut|toot)\w*/],
  ["fall injury", /gir (?:gay\w*|gai|pad\w*|ga[iy]\w*)/, /girne se/],
  ["burn", /jal (?:gay\w*|gai|ga[iy]\w*)/],
  ["cut", /kat (?:gay\w*|gai|ga[iy]\w*)/],
  ["sprain", /moch\w*/],
  ["injury", /chot(?: lag\w*)?/],
  // Feelings
  ["cramping pain", /maro[dr]/, /ainthan/],
  ["stiffness", /akda+n/, /jakda+n/, /akad\w*/, /jakad\w*/],
  ["pain", /dard/, /darad/, /dukh\w*/, /peeda/],
  ["burning", /jalan/],
  // Body parts
  ["stomach", /pe+t/, /pait/, /paet/],
  ["upper back", /peeth/],
  ["back", /kamar/],
  ["knee", /ghutn[aeo]\w*/, /godd[aeo]\w*/],
  ["shoulder", /kandh[aeo]\w*/, /mondh[aeo]\w*/],
  ["neck", /gardan\w*/],
  ["limb", /ha+th (?:pair|per|paon)\w*/, /(?:pair|per|paon) ha+th\w*/, /limbs/],
  ["hand", /ha+th\w*/],
  ["arm", /ba+[zj]u/],
  ["elbow", /kohni\w*/],
  ["wrist", /kalai\w*/],
  ["finger", /ungl[iy]\w*/],
  ["leg", /pair(?:o|on)?/, /per(?= (?:me|mein|ka|ke|ki|numb|sun)(?![a-z]))/, /pa+on/, /paav/, /taa?ng(?:e|o|on)?/],
  ["ankle", /takhn[aeo]\w*/],
  ["heel", /edi/, /aidi/, /ediyo\w*/],
  ["foot", /talw[aeo]\w*/],
  ["hip", /kulh[aeo]\w*/],
  ["joint", /jodo?n?/, /joro?n?/, /joints/],
  ["calf", /pindli\w*/],
  ["thigh", /ja+n?gh\w*/],
  ["chest", /seen[ae]/, /chh?a+ti/],
  ["ear", /kaan/, /ka+no?n?(?= (?:me|mein|pain|ka|ke)(?![a-z]))/],
  ["eye", /a+n?kh(?:e|o|on|en|ein)?/],
  ["nose", /na+k/],
  ["throat", /gal[ae]/],
  ["tooth", /da+nt\w*/, /daat/],
  ["mouth", /mu+n?h/, /mooh/],
  ["bone", /haddi\w*/],
  ["skin", /chamdi/, /twacha/],
  ["face", /chehr[ae]/],
  ["head", /s[ia]r(?= (?:me|mein|par|ka|ke)(?![a-z]))/],
  ["blood", /khoon/],
];

/** Joining words that carry no meaning of their own. */
const FILLER_ROWS: readonly WordRow[] = [
  // "burning" is a feeling; on its own it must not be read as the injury "burn".
  ["burnsense", /burning(?! urination)/],
  ["", /bahut/, /bohot/, /[zj]ya+da/, /te[zj]/, /me/, /mein/, /mei/, /ka/, /ki/, /ke/, /ko/, /par/, /hai/, /hain/, /ho/, /raha/, /rahi/, /rahe/, /hota/, /hoti/, /hona/, /aana/, /aa/, /lag/, /gaya/, /gayi/, /ne/, /aur/, /wali/, /wala/, /mujhe/, /patient/, /pt/],
];

/** Everything, in the order it must run, for working out the meaning. */
export const MEANING_ROWS: readonly WordRow[] = [
  ...LOOK_ALIKE_ROWS,
  ...NOT_A_SIDE_ROWS,
  ...SIDE_ROWS,
  ...ENGLISH_ROWS,
  ...HINDI_ROWS,
  ...FILLER_ROWS,
];

// ---------------------------------------------------------------------------
// Details typed inside the title ("raat ko", "chalne par")
// ---------------------------------------------------------------------------

const RADIATES_TO =
  "(?= (?:the )?(?:left |right |both )?(?:arms?|legs?|back|neck|jaw|shoulders?|groin|thighs?|foot|feet|hands?|chest|abdomen|stomach|head|buttocks?|knees?|calf|calves|toes?|fingers?|scrotum|testis)(?![a-z]))";

/**
 * Reads only the words that fill a detail box. Everything else in the title is
 * left as it is, because some boxes keep the doctor's own words.
 */
export const DETAIL_ROWS: readonly WordRow[] = [
  ...NOT_A_SIDE_ROWS,
  ...SIDE_ROWS,
  ["right lower", /r\.?i\.?f\.?/, /right iliac/],
  ["left lower", /l\.?i\.?f\.?/, /left iliac/],
  ["sudden", /suddenly/, /acutely/, /acha+nak/, /ekdum se/, /ekdam se/],
  ["gradual", /gradually/, /slowly/, /dh[ie]+re dh[ie]+re/],
  ["comes and goes", /on (?:&|and|n)? ?off/, /on\/off/, /kabhi kabhi/, /kabhi kabha+r/, /a+ta ja+ta/],
  ["constant", /lagata+r/, /hamesha/, /har (?:waqt|samay|time)/],
  ["at night", /raa?t (?:ko|me|mein|ke samay)/, /raa?t(?= [jz]ya+da)/],
  ["in morning", /subah (?:subah|ko|me|mein|ke samay)/, /subah(?= [jz]ya+da)/],
  ["after food", /kha+na kha+ne ke ba+d/, /kha+ne ke ba+d/],
  ["while walking", /chalne (?:par|se|me|mein)/, /chalte (?:samay|waqt|time)/],
  ["while climbing stairs", /s[ie]+dhi(?:ya+n?)? (?:chadhne|chadhte)(?: (?:par|se|samay|waqt))?/],
  ["while bending", /jhukne (?:par|se|me|mein)/],
  ["while sitting", /baithne (?:par|se|me|mein)/],
  ["while standing", /khad[ae] hone (?:par|se|me|mein)/],
  ["while lying down", /letne (?:par|se|me|mein)/],
  ["while swallowing", /nigalne (?:par|se|me|mein)/],
  ["better", /a+ra+m/, /the+k/, /thik/],
  ["severe pain", /te[zj] (?:dard|pain)/],
  ["severe", /asahniya/, /bahut te[zj]/],
  ["mild", /halk[ae]/, /halki/],
  ["cramping", /maro[dr]/, /ainthan/, /crampy/],
  ["fever", /bukha+r/, /buhkar/],
  ["dry", /su[kh]+[ia]/],
  ["blood", /khoon/],
  ["yellow", /yellowish/, /p[ie]+l[ae]/],
  ["green", /greenish/, /har[ae]/],
  ["white", /whitish/, /safed/],
  ["upper stomach", /pet (?:ke |me |mein )?(?:u+par|upper)/],
  ["lower stomach", /pet (?:ke |me |mein )?(?:n[ie]+che|lower)/],
  ["radiating to", new RegExp(`(?:going|goes|spread(?:s|ing)?|shoot(?:s|ing)?|travell?(?:s|ing)?) (?:down )?(?:to|into)${RADIATES_TO}`), new RegExp(`(?:going|goes|spread(?:s|ing)?|shoot(?:s|ing)?|travell?(?:s|ing)?) down${RADIATES_TO}`)],
];
