/** Bilingual name tables (IAST + Devanagari + English gloss). */

export interface Name {
  iast: string;
  deva: string;
  en?: string;
}

const n = (iast: string, deva: string, en?: string): Name => ({ iast, deva, en });

export const TITHIS: Name[] = [
  n('Pratipadā', 'प्रतिपदा', 'First'),
  n('Dvitīyā', 'द्वितीया', 'Second'),
  n('Tṛtīyā', 'तृतीया', 'Third'),
  n('Caturthī', 'चतुर्थी', 'Fourth'),
  n('Pañcamī', 'पञ्चमी', 'Fifth'),
  n('Ṣaṣṭhī', 'षष्ठी', 'Sixth'),
  n('Saptamī', 'सप्तमी', 'Seventh'),
  n('Aṣṭamī', 'अष्टमी', 'Eighth'),
  n('Navamī', 'नवमी', 'Ninth'),
  n('Daśamī', 'दशमी', 'Tenth'),
  n('Ekādaśī', 'एकादशी', 'Eleventh'),
  n('Dvādaśī', 'द्वादशी', 'Twelfth'),
  n('Trayodaśī', 'त्रयोदशी', 'Thirteenth'),
  n('Caturdaśī', 'चतुर्दशी', 'Fourteenth'),
];
export const PURNIMA = n('Pūrṇimā', 'पूर्णिमा', 'Full Moon');
export const AMAVASYA = n('Amāvasyā', 'अमावस्या', 'New Moon');

/** Name for tithi index 1..30. */
export function tithiName(index: number): Name {
  if (index === 15) return PURNIMA;
  if (index === 30) return AMAVASYA;
  return TITHIS[(index - 1) % 15];
}

export const PAKSHAS = {
  shukla: n('Śukla Pakṣa', 'शुक्ल पक्ष', 'Waxing fortnight'),
  krishna: n('Kṛṣṇa Pakṣa', 'कृष्ण पक्ष', 'Waning fortnight'),
};

export const NAKSHATRAS: Name[] = [
  n('Aśvinī', 'अश्विनी'),
  n('Bharaṇī', 'भरणी'),
  n('Kṛttikā', 'कृत्तिका'),
  n('Rohiṇī', 'रोहिणी'),
  n('Mṛgaśirā', 'मृगशिरा'),
  n('Ārdrā', 'आर्द्रा'),
  n('Punarvasu', 'पुनर्वसु'),
  n('Puṣya', 'पुष्य'),
  n('Āśleṣā', 'आश्लेषा'),
  n('Maghā', 'मघा'),
  n('Pūrva Phalgunī', 'पूर्व फाल्गुनी'),
  n('Uttara Phalgunī', 'उत्तर फाल्गुनी'),
  n('Hasta', 'हस्त'),
  n('Citrā', 'चित्रा'),
  n('Svātī', 'स्वाती'),
  n('Viśākhā', 'विशाखा'),
  n('Anurādhā', 'अनुराधा'),
  n('Jyeṣṭhā', 'ज्येष्ठा'),
  n('Mūla', 'मूल'),
  n('Pūrva Āṣāḍhā', 'पूर्वाषाढा'),
  n('Uttara Āṣāḍhā', 'उत्तराषाढा'),
  n('Śravaṇa', 'श्रवण'),
  n('Dhaniṣṭhā', 'धनिष्ठा'),
  n('Śatabhiṣā', 'शतभिषा'),
  n('Pūrva Bhādrapadā', 'पूर्व भाद्रपदा'),
  n('Uttara Bhādrapadā', 'उत्तर भाद्रपदा'),
  n('Revatī', 'रेवती'),
];

export const YOGAS: Name[] = [
  n('Viṣkambha', 'विष्कम्भ'),
  n('Prīti', 'प्रीति'),
  n('Āyuṣmān', 'आयुष्मान्'),
  n('Saubhāgya', 'सौभाग्य'),
  n('Śobhana', 'शोभन'),
  n('Atigaṇḍa', 'अतिगण्ड'),
  n('Sukarmā', 'सुकर्मा'),
  n('Dhṛti', 'धृति'),
  n('Śūla', 'शूल'),
  n('Gaṇḍa', 'गण्ड'),
  n('Vṛddhi', 'वृद्धि'),
  n('Dhruva', 'ध्रुव'),
  n('Vyāghāta', 'व्याघात'),
  n('Harṣaṇa', 'हर्षण'),
  n('Vajra', 'वज्र'),
  n('Siddhi', 'सिद्धि'),
  n('Vyatīpāta', 'व्यतीपात'),
  n('Variyān', 'वरीयान्'),
  n('Parigha', 'परिघ'),
  n('Śiva', 'शिव'),
  n('Siddha', 'सिद्ध'),
  n('Sādhya', 'साध्य'),
  n('Śubha', 'शुभ'),
  n('Śukla', 'शुक्ल'),
  n('Brahma', 'ब्रह्म'),
  n('Indra', 'इन्द्र'),
  n('Vaidhṛti', 'वैधृति'),
];

export const MOVABLE_KARANAS: Name[] = [
  n('Bava', 'बव'),
  n('Bālava', 'बालव'),
  n('Kaulava', 'कौलव'),
  n('Taitila', 'तैतिल'),
  n('Garaja', 'गरज'),
  n('Vaṇija', 'वणिज'),
  n('Viṣṭi (Bhadrā)', 'विष्टि (भद्रा)'),
];
export const FIXED_KARANAS = {
  kimstughna: n('Kiṃstughna', 'किंस्तुघ्न'),
  shakuni: n('Śakuni', 'शकुनि'),
  chatushpada: n('Catuṣpāda', 'चतुष्पाद'),
  naga: n('Nāga', 'नाग'),
};

/** Karana number 1..60 → name and whether it is one of the 4 fixed Karanas. */
export function karanaName(k: number): { name: Name; fixed: boolean } {
  if (k === 1) return { name: FIXED_KARANAS.kimstughna, fixed: true };
  if (k === 58) return { name: FIXED_KARANAS.shakuni, fixed: true };
  if (k === 59) return { name: FIXED_KARANAS.chatushpada, fixed: true };
  if (k === 60) return { name: FIXED_KARANAS.naga, fixed: true };
  return { name: MOVABLE_KARANAS[(k - 2) % 7], fixed: false };
}

export const VARAS: (Name & { graha: Name })[] = [
  { ...n('Ravivāra', 'रविवार', 'Sunday'), graha: n('Ravi', 'रवि', 'Sun') },
  { ...n('Somavāra', 'सोमवार', 'Monday'), graha: n('Soma', 'सोम', 'Moon') },
  { ...n('Maṅgalavāra', 'मङ्गलवार', 'Tuesday'), graha: n('Maṅgala', 'मङ्गल', 'Mars') },
  { ...n('Budhavāra', 'बुधवार', 'Wednesday'), graha: n('Budha', 'बुध', 'Mercury') },
  { ...n('Guruvāra', 'गुरुवार', 'Thursday'), graha: n('Guru', 'गुरु', 'Jupiter') },
  { ...n('Śukravāra', 'शुक्रवार', 'Friday'), graha: n('Śukra', 'शुक्र', 'Venus') },
  { ...n('Śanivāra', 'शनिवार', 'Saturday'), graha: n('Śani', 'शनि', 'Saturn') },
];

export const RASHIS: (Name & { glyph: string })[] = [
  { ...n('Meṣa', 'मेष', 'Aries'), glyph: '♈' },
  { ...n('Vṛṣabha', 'वृषभ', 'Taurus'), glyph: '♉' },
  { ...n('Mithuna', 'मिथुन', 'Gemini'), glyph: '♊' },
  { ...n('Karka', 'कर्क', 'Cancer'), glyph: '♋' },
  { ...n('Siṃha', 'सिंह', 'Leo'), glyph: '♌' },
  { ...n('Kanyā', 'कन्या', 'Virgo'), glyph: '♍' },
  { ...n('Tulā', 'तुला', 'Libra'), glyph: '♎' },
  { ...n('Vṛścika', 'वृश्चिक', 'Scorpio'), glyph: '♏' },
  { ...n('Dhanu', 'धनु', 'Sagittarius'), glyph: '♐' },
  { ...n('Makara', 'मकर', 'Capricorn'), glyph: '♑' },
  { ...n('Kumbha', 'कुम्भ', 'Aquarius'), glyph: '♒' },
  { ...n('Mīna', 'मीन', 'Pisces'), glyph: '♓' },
];

/** Lunar months, Chaitra = 0. */
export const MASAS: Name[] = [
  n('Caitra', 'चैत्र'),
  n('Vaiśākha', 'वैशाख'),
  n('Jyeṣṭha', 'ज्येष्ठ'),
  n('Āṣāḍha', 'आषाढ'),
  n('Śrāvaṇa', 'श्रावण'),
  n('Bhādrapada', 'भाद्रपद'),
  n('Āśvina', 'आश्विन'),
  n('Kārtika', 'कार्तिक'),
  n('Mārgaśīrṣa', 'मार्गशीर्ष'),
  n('Pauṣa', 'पौष'),
  n('Māgha', 'माघ'),
  n('Phālguna', 'फाल्गुन'),
];
