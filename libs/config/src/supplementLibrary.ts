/**
 * Zero-DB-cost, evidence-based Indian Gym Supplement Guides, Goal Stacks, and
 * Fake-Supplement Safety Checklist — 100% Bilingual (English + Hindi Devanagari).
 */

export type SupplementTier = 'essential' | 'performance' | 'caution'

export interface SupplementGuide {
  id: string
  title: string
  hindiTitle: string
  tier: SupplementTier
  category: 'protein' | 'strength' | 'vitamins' | 'energy' | 'recovery' | 'swap'
  dosage: string
  hindiDosage: string
  timing: string
  hindiTiming: string
  monthlyInr: string
  image: string
  summary: string
  hindiSummary: string
  benefits: string[]
  hindiBenefits: string[]
  cautions: string[]
  hindiCautions: string[]
  desiFoodSwap: string
  hindiDesiFoodSwap: string
}

export interface SupplementStack {
  id: string
  title: string
  hindiTitle: string
  level: 'beginner' | 'intermediate' | 'advanced'
  goal: string
  hindiGoal: string
  monthlyInr: string
  dietNote: string
  hindiDietNote: string
  image: string
  items: {
    name: string
    hindiName: string
    dose: string
    timing: string
    hindiTiming: string
  }[]
  coachTips: string[]
  hindiCoachTips: string[]
}

export const SUPPLEMENT_TIER_LABELS: Record<SupplementTier, { en: string; hi: string }> = {
  essential: { en: 'Tier 1 · Essential', hi: 'टियर 1 · ज़रूरी' },
  performance: { en: 'Tier 2 · Performance', hi: 'टियर 2 · परफॉर्मेंस' },
  caution: { en: 'Caution · Smart Swap', hi: 'सावधानी · देसी विकल्प' },
}

export const SUPPLEMENT_GUIDES: SupplementGuide[] = [
  {
    id: 'whey-protein',
    title: 'Whey Protein (Concentrate / Isolate)',
    hindiTitle: 'व्हे प्रोटीन (कंसंट्रेट / आइसोलेट)',
    tier: 'essential',
    category: 'protein',
    dosage: '1–2 scoops/day (24–48g protein)',
    hindiDosage: '1–2 स्कूप रोज़ाना (24–48g प्रोटीन)',
    timing: 'Post-workout in cold water, or blended with morning oats/sattu',
    hindiTiming: 'वर्कआउट के बाद ठंडे पानी में, या सुबह ओट्स/सत्तू के साथ',
    monthlyInr: '₹1,800 – ₹2,800/mo',
    image: '/images/foods/milk_shake.jpg',
    summary:
      'Fast-digesting dairy protein made from milk whey. Convenient way to complete your daily 1.6–2.0g/kg protein target without excess calories.',
    hindiSummary:
      'दूध से बना तेज़ी से पचने वाला प्रोटीन। बिना ज़्यादा कैलोरी बढ़ाए रोज़ाना 1.6–2.0g प्रति किलो प्रोटीन लक्ष्य पूरा करने का आसान तरीका।',
    benefits: [
      '24g complete protein with high leucine (~2.5g) per 120–130 kcal scoop',
      'Faster muscle repair after heavy strength or fat-loss training',
      'Saves cooking time for students & working professionals',
    ],
    hindiBenefits: [
      'सिर्फ 120–130 kcal में 24 ग्राम कम्प्लीट प्रोटीन और भरपूर ल्यूसीन',
      'हैवी वर्कआउट और फैट लॉस के बाद मसल्स की तेज़ रिकवरी',
      'छात्रों और नौकरीपेशा लोगों के लिए समय बचाने वाला आसान विकल्प',
    ],
    cautions: [
      'Not magic — only supplements whole food; prioritize dal, paneer, soya, eggs & chicken first',
      'Choose Whey Isolate if regular concentrate causes bloating/lactose discomfort',
      'Always verify FSSAI number & scratch-code batch authenticity on brand website',
    ],
    hindiCautions: [
      'यह कोई जादू नहीं — पहले घर का भोजन (पनीर, सोया, अंडे, चिकन, दाल) पूरा करें',
      'दूध से गैस/ब्लोटिंग हो तो कंसंट्रेट की जगह व्हे आइसोलेट चुनें',
      'हमेशा बॉक्स पर FSSAI नंबर और ब्रांड वेबसाइट पर स्क्रैच-कोड ज़रूर जाँचें',
    ],
    desiFoodSwap: '1 scoop whey (24g P) ≈ 50g boiled soya chunks OR 6 boiled egg whites OR 130g paneer',
    hindiDesiFoodSwap: '1 स्कूप व्हे (24g प्रोटीन) ≈ 50g उबले सोया चंक्स या 6 उबले अंडों की सफेदी या 130g पनीर',
  },
  {
    id: 'creatine-monohydrate',
    title: 'Creatine Monohydrate (Micronized)',
    hindiTitle: 'क्रिएटिन मोनोहाइड्रेट (माइक्रोनाइज़्ड)',
    tier: 'essential',
    category: 'strength',
    dosage: '3g – 5g daily (1 level scoop)',
    hindiDosage: '3g – 5g रोज़ाना (1 छोटा स्कूप)',
    timing: 'Anytime daily (post-workout with water/shake or with a carb meal)',
    hindiTiming: 'दिन में कभी भी (वर्कआउट के बाद पानी/शेक या भोजन के साथ)',
    monthlyInr: '₹450 – ₹700/mo',
    image: '/images/foods/sattu_drink.jpg',
    summary:
      'Most researched, safest, and highest value-for-money strength supplement in sports science. Especially effective for Indian vegetarians.',
    hindiSummary:
      'दुनिया का सबसे ज़्यादा रिसर्च किया गया, सुरक्षित और किफायती स्ट्रेंथ सप्लीमेंट। भारतीय शाकाहारियों के लिए विशेष रूप से असरदार।',
    benefits: [
      'Increases strength & allows 1–2 extra heavy reps on squats, bench & deadlift',
      'Draws water inside muscle cells for fuller look & faster ATP energy refill',
      'No loading phase required — steady 3–5g/day saturates muscles in 3–4 weeks',
    ],
    hindiBenefits: [
      'स्क्वाट, बेंच प्रेस और डेडलिफ्ट में ताकत व 1–2 अतिरिक्त रेप्स बढ़ाता है',
      'मसल्स के अंदर पानी खींचकर उन्हें भरा हुआ दिखाता है और तेज़ एनर्जी देता है',
      'लोडिंग फेज़ की ज़रूरत नहीं — रोज़ 3–5 ग्राम लेने से 3–4 हफ्तों में पूरा असर आता है',
    ],
    cautions: [
      'Drink 3.5–4.5L water daily to prevent mild cramps or dehydration',
      'Safe for healthy kidneys; anyone with pre-existing kidney disease must consult a doctor first',
      'Take every day (including rest days); expect 0.5–1.5 kg healthy intramuscular water gain',
    ],
    hindiCautions: [
      'रोज़ाना 3.5–4.5 लीटर पानी ज़रूर पिएँ ताकि डिहाइड्रेशन न हो',
      'स्वस्थ किडनी के लिए पूरी तरह सुरक्षित; किडनी रोग होने पर डॉक्टर से सलाह लें',
      'रेस्ट डे पर भी रोज़ लें; शुरुआत में मसल्स में 0.5–1.5 किलो पानी का सामान्य वजन बढ़ सकता है',
    ],
    desiFoodSwap: 'Plain unflavored Creapure / lab-tested monohydrate beats expensive flavored blends',
    hindiDesiFoodSwap: 'महँगे फ्लेवर्ड ब्लेंड के बजाय सादा लैब-टेस्टेड अनफ्लेवर्ड क्रिएटिन मोनोहाइड्रेट ही सबसे अच्छा है',
  },
  {
    id: 'multivitamin-d3-b12',
    title: 'Multivitamin + Vitamin D3 & B12',
    hindiTitle: 'मल्टीविटामिन + विटामिन D3 व B12',
    tier: 'essential',
    category: 'vitamins',
    dosage: '1 Multivitamin daily + D3 (60,000 IU weekly if deficient)',
    hindiDosage: '1 मल्टीविटामिन रोज़ + D3 (कमी होने पर डॉक्टर अनुसार साप्ताहिक)',
    timing: 'After breakfast or lunch (with healthy fats for absorption)',
    hindiTiming: 'नाश्ते या लंच के बाद (ताकि फैट के साथ सही से अवशोषित हो)',
    monthlyInr: '₹250 – ₹450/mo',
    image: '/images/foods/green_salad.jpg',
    summary:
      'Over 70% of Indian gym-goers test low in Vitamin D3 and B12 — fixing micronutrient gaps immediately boosts energy, mood, and bone strength.',
    hindiSummary:
      '70% से अधिक भारतीयों में विटामिन D3 और B12 की कमी पाई जाती है — इसे पूरा करने से थकान दूर होती है और हड्डियाँ व ताकत बढ़ती है।',
    benefits: [
      'Vitamin D3 supports testosterone, bone density, immunity & joint health',
      'Vitamin B12 prevents nerve fatigue & weakness (especially crucial for pure vegetarians)',
      'Zinc & Iron support daily workout stamina and recovery',
    ],
    hindiBenefits: [
      'विटामिन D3 हड्डियों की मज़बूती, इम्युनिटी और हार्मोन संतुलन में मदद करता है',
      'विटामिन B12 थकान व कमज़ोरी दूर करता है (शाकाहारियों के लिए अत्यंत आवश्यक)',
      'जिंक और आयरन रोज़ाना स्टैमिना व रिकवरी बेहतर करते हैं',
    ],
    cautions: [
      'Get a basic annual blood test (Vit D, B12, CBC) before taking high-dose D3 sachets',
      'Never exceed recommended daily dosage of fat-soluble vitamins (A, D, E, K)',
    ],
    hindiCautions: [
      'हाई-डोज़ विटामिन D3 लेने से पहले साल में एक बार ब्लड टेस्ट (Vit D, B12) करा लें',
      'निर्धारित मात्रा से अधिक विटामिन सप्लीमेंट कभी न लें',
    ],
    desiFoodSwap: '15–20 min morning sunlight + 1 plate seasonal green sabzi + curd/milk daily',
    hindiDesiFoodSwap: 'रोज़ सुबह 15–20 मिनट धूप + 1 कटोरी हरी सब्ज़ी + दही और दूध शामिल करें',
  },
  {
    id: 'omega-3-fish-oil',
    title: 'Omega-3 Fish Oil (EPA + DHA) / Veg Algal',
    hindiTitle: 'ओमेगा-3 फिश ऑयल / वेज एल्गल DHA',
    tier: 'performance',
    category: 'recovery',
    dosage: '1,000–2,000 mg combined fish oil (500–1,000 mg EPA+DHA)',
    hindiDosage: '1–2 सॉफ्टजेल रोज़ाना (500–1,000 mg EPA+DHA)',
    timing: 'Right after lunch or dinner to avoid fishy burps',
    hindiTiming: 'लंच या डिनर के तुरंत बाद',
    monthlyInr: '₹400 – ₹650/mo',
    image: '/images/foods/fish_tikka.jpg',
    summary:
      'Anti-inflammatory essential fatty acids that protect knees, shoulders, and heart health during heavy lifting phases.',
    hindiSummary:
      'जोड़ों (घुटनों व कंधों) की सूजन कम करने और दिल की सेहत के लिए ज़रूरी हेल्दी फैटी एसिड्स।',
    benefits: [
      'Reduces post-workout muscle soreness (DOMS) and joint stiffness',
      'Supports heart health, healthy cholesterol, and brain focus',
      'Triple-strength enteric-coated capsules prevent aftertaste',
    ],
    hindiBenefits: [
      'जिम के बाद मांसपेशियों के दर्द (DOMS) और जोड़ों की अकड़न को कम करता है',
      'दिल की सेहत, अच्छे कोलेस्ट्रॉल और मानसिक फोकस में सहायक',
      'एंटेरिक-कोटेड कैप्सूल से डकार या गंध की समस्या नहीं होती',
    ],
    cautions: [
      'Check actual EPA + DHA milligrams on the back label — not just total oil weight',
      'Pure vegetarians can pick Plant Algal Omega-3 or add 1 tbsp roasted flaxseeds + 2 walnuts daily',
    ],
    hindiCautions: [
      'पीछे लेबल पर कुल तेल नहीं बल्कि असली EPA + DHA की मात्रा (mg) देखें',
      'शुद्ध शाकाहारी एल्गल ओमेगा-3 या रोज़ 1 चम्मच भुनी अलसी + 2 अखरोट ले सकते हैं',
    ],
    desiFoodSwap: '150g Rohu/Surmai fish 2×/week OR 1 tbsp ground flaxseed (alsi) + 2–3 walnuts daily',
    hindiDesiFoodSwap: 'हफ्ते में 2 बार 150g रोहू/सुरमई मछली या रोज़ 1 चम्मच पिसी अलसी + 2–3 अखरोट',
  },
  {
    id: 'preworkout-black-coffee',
    title: 'Pre-Workout vs. Desi Black Coffee',
    hindiTitle: 'प्री-वर्कआउट बनाम देसी ब्लैक कॉफी',
    tier: 'performance',
    category: 'energy',
    dosage: '100–200 mg caffeine (1–2 tsp black coffee OR ½–1 scoop pre)',
    hindiDosage: '100–200 mg कैफीन (1–2 चम्मच ब्लैक कॉफी या ½–1 स्कूप प्री-वर्कआउट)',
    timing: '25–35 minutes before training (avoid within 6 hrs of sleep)',
    hindiTiming: 'वर्कआउट से 25–35 मिनट पहले (सोने से 6 घंटे पहले न लें)',
    monthlyInr: '₹150 (Coffee) – ₹1,400/mo',
    image: '/images/foods/banana.jpg',
    summary:
      'Boosts focus, alertness, and training intensity. For 90% of members, ₹5 black coffee + 1 banana + pinch pink salt beats costly pre-workout tubs!',
    hindiSummary:
      'जिम में फोकस और एनर्जी बढ़ाता है। 90% लोगों के लिए ₹5 की ब्लैक कॉफी + 1 केला + चुटकी सेंधा नमक महँगे प्री-वर्कआउट से बेहतर है!',
    benefits: [
      'Sharpens mind-muscle focus & delays perceived fatigue on tough leg/back days',
      'Black coffee delivers clean caffeine at ₹5/cup with zero artificial dyes',
      'Adding a pinch of pink salt + water improves gym pump naturally',
    ],
    hindiBenefits: [
      'हैवी लेग या बैक डे पर फोकस बढ़ाता है और जल्दी थकान नहीं होने देता',
      'ब्लैक कॉफी सिर्फ ₹5 में बिना किसी कृत्रिम रंग के साफ़ कैफीन देती है',
      'पानी में चुटकी भर सेंधा नमक मिलाने से वर्कआउट के दौरान बेहतर पंप मिलता है',
    ],
    cautions: [
      'Avoid evening high-stim pre-workouts after 6:00 PM — poor sleep ruins fat loss & muscle growth',
      'Never exceed 300–400 mg total caffeine/day; avoid if you have high BP or heart palpitations',
    ],
    hindiCautions: [
      'शाम 6 बजे के बाद तेज़ प्री-वर्कआउट न लें — नींद खराब होने से मसल ग्रोथ रुकती है',
      'हाई ब्लड प्रेशर या घबराहट की समस्या हो तो कैफीन से बचें',
    ],
    desiFoodSwap: '1 cup hot/iced black coffee (0 sugar) + 1 medium banana + pinch kala namak (₹12 total!)',
    hindiDesiFoodSwap: '1 कप ब्लैक कॉफी (बिना चीनी) + 1 केला + चुटकी काला नमक (कुल ₹12!)',
  },
  {
    id: 'electrolytes-hydration',
    title: 'Electrolytes & Desi Nimbu-Salt Hydration',
    hindiTitle: 'इलेक्ट्रोलाइट्स व देसी नींबू-नमक ड्रिंक',
    tier: 'essential',
    category: 'recovery',
    dosage: '1 glass (500–750 ml) during intense/sweaty gym sessions',
    hindiDosage: 'इंटेंस या गर्मी के वर्कआउट के बीच 500–750 ml पानी के साथ',
    timing: 'Intra-workout (sip slowly between heavy sets)',
    hindiTiming: 'वर्कआउट के दौरान (सेट के बीच धीरे-धीरे घूँट भरें)',
    monthlyInr: '₹100 – ₹350/mo',
    image: '/images/foods/sattu_drink.jpg',
    summary:
      'Sweating in Indian summer gyms rapidly drains sodium & potassium — replacing electrolytes prevents dizziness, headaches, and sudden strength drops.',
    hindiSummary:
      'गर्मी में ज़्यादा पसीना आने से शरीर से सोडियम व पोटैशियम निकल जाता है — इलेक्ट्रोलाइट्स लेने से चक्कर, सिरदर्द और कमज़ोरी नहीं होती।',
    benefits: [
      'Prevents muscle cramps & mid-workout energy crash in hot/humid weather',
      'Maintains blood volume for stronger pumps and endurance',
      'Costs almost nothing when made fresh with lemon + pink/black salt',
    ],
    hindiBenefits: [
      'गर्मी व उमस में मांसपेशियों की ऐंठन (क्रैम्प्स) और थकान से बचाता है',
      'वर्कआउट के दौरान लगातार स्टैमिना और बेहतर मसल पंप बनाए रखता है',
      'नींबू और सेंधा नमक से घर पर मात्र ₹3 में तैयार हो जाता है',
    ],
    cautions: [
      'Skip high-sugar neon sports drinks during fat loss — use 0-sugar electrolytes or nimbu-salt water',
      'People with high blood pressure should moderate added sodium per doctor advice',
    ],
    hindiCautions: [
      'फैट लॉस के दौरान ज़्यादा चीनी वाले स्पोर्ट्स ड्रिंक न पिएँ — बिना चीनी का नींबू-नमक पानी लें',
      'हाई बीपी के मरीज़ नमक की मात्रा डॉक्टर की सलाह से रखें',
    ],
    desiFoodSwap: '700 ml chilled water + ½ lemon + ¼ tsp pink salt (sendha namak) — ₹3 intra-workout!',
    hindiDesiFoodSwap: '700 ml ठंडा पानी + ½ नींबू + ¼ चम्मच सेंधा नमक — सिर्फ ₹3 में बेस्ट इंट्रा-वर्कआउट!',
  },
  {
    id: 'magnesium-sleep',
    title: 'Magnesium Glycinate / ZMA (Deep Sleep)',
    hindiTitle: 'मैग्नीशियम ग्लाइसिनेट / ZMA (गहरी नींद)',
    tier: 'performance',
    category: 'recovery',
    dosage: '200–350 mg elemental Magnesium (Glycinate or Citrate)',
    hindiDosage: '200–350 mg एलिमेंटल मैग्नीशियम (ग्लाइसिनेट)',
    timing: '30–45 minutes before bedtime',
    hindiTiming: 'रात को सोने से 30–45 मिनट पहले',
    monthlyInr: '₹550 – ₹850/mo',
    image: '/images/foods/almonds.jpg',
    summary:
      'Muscles grow during deep sleep, not inside the gym. Magnesium Glycinate calms the nervous system after intense evening workouts.',
    hindiSummary:
      'मसल्स जिम में नहीं बल्कि रात की गहरी नींद में बनती हैं। मैग्नीशियम शाम के भारी वर्कआउट के बाद शरीर व दिमाग को शांत करता है।',
    benefits: [
      'Improves deep sleep quality and overnight muscle recovery',
      'Helps relax tight calves/hamstrings and lowers evening stress',
      'Glycinate form is gentle on stomach (unlike cheap Magnesium Oxide)',
    ],
    hindiBenefits: [
      'गहरी नींद की गुणवत्ता और रात भर की मसल रिकवरी को बेहतर करता है',
      'कठिन वर्कआउट के बाद तनाव और पैरों की जकड़न को कम करता है',
      'ग्लाइसिनेट फॉर्म पेट के लिए हल्का और आसानी से पचने वाला होता है',
    ],
    cautions: [
      'Avoid cheap Magnesium Oxide (poor absorption); check label for Glycinate / Bisglycinate',
      'Do not take with high-dose calcium at the exact same minute',
    ],
    hindiCautions: [
      'सस्ते मैग्नीशियम ऑक्साइड से बचें — लेबल पर ग्लाइसिनेट (Glycinate) लिखा होना चाहिए',
      'इसे कैल्शियम की गोली के ठीक साथ न लें',
    ],
    desiFoodSwap: '2 tbsp pumpkin seeds + 10 soaked almonds + 1 cup palak + warm haldi doodh at night',
    hindiDesiFoodSwap: '2 चम्मच कद्दू के बीज + 10 भीगे बादाम + पालक + रात को गुनगुना हल्दी दूध',
  },
  {
    id: 'mass-gainer-reality',
    title: 'Mass Gainers — Honest Reality Check',
    hindiTitle: 'मास गेनर — सच्चाई और देसी विकल्प',
    tier: 'caution',
    category: 'swap',
    dosage: 'Skip sugary tubs → Make Homemade Desi Gainer Shake instead!',
    hindiDosage: 'चीनी वाले डिब्बों से बचें → घर का देसी गेनर शेक बनाएँ!',
    timing: 'Post-workout OR between lunch & evening snack',
    hindiTiming: 'वर्कआउट के बाद या शाम के स्नैक में',
    monthlyInr: 'Save ₹2,000+/mo',
    image: '/images/foods/peanut_butter.jpg',
    summary:
      'Most cheap mass gainers are 75–85% maltodextrin (refined starch/sugar) that causes belly fat & acne. A 2-minute homemade desi shake delivers cleaner calories & real micronutrients for half the cost.',
    hindiSummary:
      'अधिकतर सस्ते मास गेनर में 75–85% माल्टोडेक्सट्रिन (रिफाइंड शुगर/स्टार्च) होता है जिससे सिर्फ पेट की चर्बी बढ़ती है। घर का देसी शेक आधे दाम में साफ़ मसल गेन देता है।',
    benefits: [
      'Homemade Desi Gainer: 300 ml milk + 50g oats + 40g sattu + 1 banana + 1 tbsp peanut butter = 680 kcal · 29g Protein · ~₹42!',
      'Zero hidden maltodextrin spikes, cleaner lean weight gain, better gut health',
      'Add 1 scoop plain whey if you want 53g protein in one clean shake',
    ],
    hindiBenefits: [
      'घर का देसी गेनर: 300 ml दूध + 50g ओट्स + 40g सत्तू + 1 केला + 1 चम्मच पीनट बटर = 680 kcal · 29g प्रोटीन · सिर्फ ₹42!',
      'बिना छिपी चीनी के साफ़ मसल गेन और बेहतर पाचन',
      'ज़्यादा प्रोटीन के लिए इसमें 1 स्कूप व्हे प्रोटीन मिला सकते हैं (53g प्रोटीन)',
    ],
    cautions: [
      'Always read nutrition labels: if 1 serving is 150g–250g powder with < 20g protein, it is mostly cheap sugar',
      'Never buy unsealed or steep-discount local gym-counter mass gainers without lab verification',
    ],
    hindiCautions: [
      'लेबल ज़रूर पढ़ें: अगर 150–250g पाउडर में 20g से कम प्रोटीन है तो वह सिर्फ सस्ता स्टार्च है',
      'बिना सील या बिना लैब-रिपोर्ट के बहुत सस्ते लोकल गेनर कभी न खरीदें',
    ],
    desiFoodSwap: 'Desi Bulk Shake (Milk + Oats + Sattu + Banana + Peanut Butter) + 50g Soya + Paneer Meals',
    hindiDesiFoodSwap: 'देसी गेनर शेक (दूध + ओट्स + सत्तू + केला + पीनट बटर) + सोया व पनीर डाइट',
  },
]

export const SUPPLEMENT_STACKS: SupplementStack[] = [
  {
    id: 'student-budget-stack',
    title: 'Student / Beginner Budget Stack',
    hindiTitle: 'छात्र / शुरुआती बजट सप्लीमेंट स्टैक',
    level: 'beginner',
    goal: 'Maximum Results Under ₹750/month',
    hindiGoal: '₹750/महीने से कम में बेहतरीन रिज़ल्ट',
    monthlyInr: '~₹700 / month',
    dietNote: 'Pair with Soya Chunks, Sattu, Paneer, Eggs & Dal-Roti to hit daily protein',
    hindiDietNote: 'प्रोटीन के लिए रोज़ाना सोया चंक्स, सत्तू, पनीर, अंडे व दाल-रोटी के साथ लें',
    image: '/images/foods/sattu_drink.jpg',
    items: [
      {
        name: 'Creatine Monohydrate (Unflavored)',
        hindiName: 'क्रिएटिन मोनोहाइड्रेट (सादा)',
        dose: '3g – 5g daily',
        timing: 'Post-workout with water',
        hindiTiming: 'वर्कआउट के बाद पानी के साथ',
      },
      {
        name: 'Basic Multivitamin + Vit D3',
        hindiName: 'बेसिक मल्टीविटामिन + विटामिन D3',
        dose: '1 tablet daily',
        timing: 'After breakfast',
        hindiTiming: 'नाश्ते के बाद',
      },
      {
        name: 'Desi Black Coffee + Nimbu Pink Salt',
        hindiName: 'ब्लैक कॉफी + नींबू सेंधा नमक पानी',
        dose: '1 cup pre + 1 bottle intra',
        timing: '30 min before & during gym',
        hindiTiming: 'जिम से 30 मिनट पहले व वर्कआउट के बीच',
      },
    ],
    coachTips: [
      'Save money on fancy pre-workouts & BCAAs — spend it on real eggs, paneer, milk & soya!',
      'Drink 4L water daily while on Creatine and sleep 7.5+ hours.',
    ],
    hindiCoachTips: [
      'महँगे प्री-वर्कआउट व BCAA पर पैसा बर्बाद न करें — असली भोजन (पनीर, अंडे, सोया, दूध) पर खर्च करें!',
      'क्रिएटिन के साथ रोज़ 4 लीटर पानी पिएँ और 7.5+ घंटे की नींद लें।',
    ],
  },
  {
    id: 'pure-veg-muscle-stack',
    title: 'Pure Veg Strength & Muscle Stack',
    hindiTitle: 'शुद्ध शाकाहारी मसल व स्ट्रेंथ स्टैक',
    level: 'intermediate',
    goal: 'Complete Veg Protein + Strength + B12/D3',
    hindiGoal: 'वेज प्रोटीन + ताकत + B12/D3 पूर्ति',
    monthlyInr: '~₹2,400 / month',
    dietNote: 'Bridges the exact amino-acid, creatine & B12 gaps in Indian vegetarian diets',
    hindiDietNote: 'भारतीय शाकाहारी डाइट में प्रोटीन, क्रिएटिन और विटामिन B12 की कमी को पूरा करता है',
    image: '/images/foods/paneer_bhurji.jpg',
    items: [
      {
        name: 'Whey Protein Concentrate (Lab-Tested)',
        hindiName: 'व्हे प्रोटीन कंसंट्रेट (लैब-टेस्टेड)',
        dose: '1 scoop (24g P) daily',
        timing: 'Post-workout in water',
        hindiTiming: 'वर्कआउट के बाद पानी में',
      },
      {
        name: 'Creatine Monohydrate',
        hindiName: 'क्रिएटिन मोनोहाइड्रेट',
        dose: '3g – 5g daily',
        timing: 'Mixed into post-workout whey',
        hindiTiming: 'पोस्ट-वर्कआउट व्हे शेक के साथ',
      },
      {
        name: 'Multivitamin + B12 + Vitamin D3',
        hindiName: 'मल्टीविटामिन + B12 + विटामिन D3',
        dose: '1 tablet daily',
        timing: 'After lunch',
        hindiTiming: 'दोपहर के भोजन के बाद',
      },
    ],
    coachTips: [
      'Vegetarians experience the biggest strength jump on Creatine because veg food has near-zero creatine.',
      'Combine with 50g soya + 150g paneer + 1 katori dahi to hit 120g+ daily veg protein easily.',
    ],
    hindiCoachTips: [
      'शाकाहारी भोजन में क्रिएटिन नहीं होता, इसलिए शाकाहारियों को क्रिएटिन से सबसे तेज़ ताकत मिलती है।',
      'आसानी से 120g+ प्रोटीन के लिए रोज़ 50g सोया + 150g पनीर + दही साथ लें।',
    ],
  },
  {
    id: 'fat-loss-shred-stack',
    title: 'Fat-Loss & Lean Cut Stack',
    hindiTitle: 'फैट-लॉस और लीन कट स्टैक',
    level: 'intermediate',
    goal: 'Protect Muscle While In Calorie Deficit',
    hindiGoal: 'कैलोरी डेफिसिट में मसल्स की सुरक्षा',
    monthlyInr: '~₹2,550 / month',
    dietNote: 'Zero fat-burner pills — clean protein, caffeine, hydration & micronutrients only',
    hindiDietNote: 'कोई भी नुकसानदेह फैट-बर्नर गोली नहीं — सिर्फ साफ़ प्रोटीन, ब्लैक कॉफी और विटामिन',
    image: '/images/foods/green_salad.jpg',
    items: [
      {
        name: 'Whey Isolate / Low-Carb Whey',
        hindiName: 'व्हे आइसोलेट / लो-कार्ब व्हे',
        dose: '1 scoop (120 kcal · 25g P)',
        timing: 'Post-workout or evening craving swap',
        hindiTiming: 'वर्कआउट के बाद या शाम की भूख में',
      },
      {
        name: 'Black Coffee + Pink Salt Electrolytes',
        hindiName: 'ब्लैक कॉफी + सेंधा नमक इलेक्ट्रोलाइट्स',
        dose: '1 cup pre + 700ml intra',
        timing: 'Before morning walk / gym session',
        hindiTiming: 'सुबह की वॉक या जिम से पहले',
      },
      {
        name: 'Omega-3 + Daily Multivitamin',
        hindiName: 'ओमेगा-3 + डेली मल्टीविटामिन',
        dose: '1 capsule each',
        timing: 'After lunch',
        hindiTiming: 'लंच के बाद',
      },
    ],
    coachTips: [
      'Skip shady "fat burner" capsules — a 450 kcal diet deficit + 10,000 steps burns real fat safely!',
      'Keep protein high (1.8–2.0g/kg) so you lose belly fat, not muscle.',
    ],
    hindiCoachTips: [
      'नुकसानदेह "फैट-बर्नर" गोलियों से बचें — 450 kcal डेफिसिट + 10,000 कदम सुरक्षित रूप से चर्बी घटाते हैं!',
      'प्रोटीन उच्च रखें ताकि मसल्स नहीं बल्कि सिर्फ पेट की चर्बी घटे।',
    ],
  },
  {
    id: 'advanced-performance-stack',
    title: 'Advanced Strength & Recovery Stack',
    hindiTitle: 'एडवांस्ड स्ट्रेंथ और रिकवरी स्टैक',
    level: 'advanced',
    goal: 'Heavy 5–6 Day Lifting & Deep Recovery',
    hindiGoal: 'हैवी 5–6 दिन ट्रेनिंग व तेज़ रिकवरी',
    monthlyInr: '~₹3,400 / month',
    dietNote: 'Built for intermediate-to-advanced athletes hitting heavy compound PRs',
    hindiDietNote: 'हैवी लिफ्टिंग और 5–6 दिन इंटेंस ट्रेनिंग करने वाले सदस्यों के लिए',
    image: '/images/foods/tandoori_chicken.jpg',
    items: [
      {
        name: 'Whey Protein (1–2 Scoops)',
        hindiName: 'व्हे प्रोटीन (1–2 स्कूप)',
        dose: '24g – 48g protein/day',
        timing: 'Post-workout & morning oats',
        hindiTiming: 'वर्कआउट के बाद व सुबह ओट्स में',
      },
      {
        name: 'Creatine Monohydrate',
        hindiName: 'क्रिएटिन मोनोहाइड्रेट',
        dose: '5g daily',
        timing: 'Post-workout every day',
        hindiTiming: 'रोज़ाना वर्कआउट के बाद',
      },
      {
        name: 'Omega-3 Triple Strength',
        hindiName: 'ओमेगा-3 ट्रिपल स्ट्रेंथ',
        dose: '1,000 mg EPA+DHA',
        timing: 'After dinner',
        hindiTiming: 'रात के खाने के बाद',
      },
      {
        name: 'Magnesium Glycinate',
        hindiName: 'मैग्नीशियम ग्लाइसिनेट',
        dose: '300 mg elemental',
        timing: '30 min before sleep',
        hindiTiming: 'सोने से 30 मिनट पहले',
      },
    ],
    coachTips: [
      'Track sleep hours and 4L+ water intake alongside this stack to unlock PR progress.',
      'Re-test blood work (Vit D, B12, Lipid, Kidney/Liver panel) once a year like a pro athlete.',
    ],
    hindiCoachTips: [
      'बेस्ट रिज़ल्ट के लिए 7.5–8 घंटे नींद और 4+ लीटर पानी ज़रूर ट्रैक करें।',
      'साल में एक बार बेसिक हेल्थ ब्लड टेस्ट ज़रूर करवाएँ।',
    ],
  },
]

export const SUPPLEMENT_SAFETY_CHECKLIST: { title: string; hindiTitle: string; detail: string; hindiDetail: string }[] = [
  {
    title: '1. Verify FSSAI & Brand Scratch Code',
    hindiTitle: '1. FSSAI लाइसेंस और स्क्रैच-कोड जाँचें',
    detail: 'Always scan the authenticity QR or enter the scratch code on the official brand website before opening the seal.',
    hindiDetail: 'सील खोलने से पहले आधिकारिक ब्रांड वेबसाइट पर स्क्रैच-कोड या QR स्कैन करके असली होने की पुष्टि करें।',
  },
  {
    title: '2. Buy Official / Lab-Tested Brands Only',
    hindiTitle: '2. केवल आधिकारिक व लैब-टेस्टेड ब्रांड चुनें',
    detail: 'Avoid unverified local tubs or unrealistic 50% off deals. Look for third-party protein accuracy tests (Trustified / Informed Choice).',
    hindiDetail: 'अविश्वसनीय 50% छूट या बिना लैब-रिपोर्ट वाले लोकल डिब्बों से बचें। थर्ड-पार्टी लैब-टेस्टेड ब्रांड ही लें।',
  },
  {
    title: '3. Food First — Supplements Fill Gaps',
    hindiTitle: '3. पहले घर का भोजन — सप्लीमेंट सिर्फ सहयोगी हैं',
    detail: '85% of your transformation comes from calorie balance, protein-rich home food, progressive lifting, and 7–8 hrs sleep.',
    hindiDetail: '85% परिणाम सही कैलोरी, घर के प्रोटीन-युक्त भोजन, नियमित वर्कआउट और 7–8 घंटे नींद से आते हैं।',
  },
  {
    title: '4. Hit 3.5L – 4.5L Daily Water Intake',
    hindiTitle: '4. रोज़ाना 3.5 – 4.5 लीटर पानी ज़रूर पिएँ',
    detail: 'Higher protein and creatine require consistent hydration throughout the day — especially during hot Indian summers.',
    hindiDetail: 'प्रोटीन और क्रिएटिन के साथ दिनभर पर्याप्त पानी पीना आवश्यक है — खासकर भारतीय गर्मियों में।',
  },
  {
    title: '5. Medical Safety Disclaimer',
    hindiTitle: '5. मेडिकल सुरक्षा निर्देश',
    detail: 'Members under 18, pregnant/nursing women, or anyone with kidney, liver, thyroid, or heart conditions must consult a physician first.',
    hindiDetail: '18 वर्ष से कम उम्र, गर्भवती महिलाओं या किडनी, लिवर, थायरॉइड व हृदय रोग से पीड़ित सदस्यों को पहले डॉक्टर की सलाह लेनी चाहिए।',
  },
]
