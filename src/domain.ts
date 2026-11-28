export const fields = [
  "employer",
  "site",
  "period",
  "rate",
  "days",
  "paid",
  "deduction",
] as const;
export type Field = (typeof fields)[number];
export type Fact = {
  value: string | number | null;
  status: "draft" | "confirmed" | "unknown";
  sources: string[];
};
export type Turn = {
  id: string;
  text: string;
  at: string;
  field: Field | "story" | "review";
  audio?: string;
};
export type Attachment = {
  id: string;
  name: string;
  type: string;
  note: string;
};
export type Case = {
  id: string;
  created: string;
  revision: number;
  approvedRevision: number | null;
  facts: Record<Field, Fact>;
  turns: Turn[];
  history: { field: Field; before: Fact; after: Fact; at: string }[];
  attachments: Attachment[];
  fictional: boolean;
};
export const labels: Record<Field, string> = {
  employer: "Who hired you",
  site: "Worksite / landmark",
  period: "When you worked",
  rate: "Daily rate",
  days: "Days worked",
  paid: "Payments received",
  deduction: "Deduction / disagreement",
};
export const hiLabels: Record<Field, string> = {
  employer: "काम किसने दिया",
  site: "काम की जगह",
  period: "काम कब किया",
  rate: "रोज़ की मज़दूरी",
  days: "काम के दिन",
  paid: "मिले हुए पैसे",
  deduction: "कटौती / असहमति",
};
export const questions: Record<Field, string> = {
  employer:
    "काम किसने दिया था? नाम याद न हो तो ठेकेदार के बारे में जो याद है, बताइए।",
  site: "काम कहाँ किया था? जगह का नाम या पास की कोई पहचान बताइए।",
  period:
    "काम कब शुरू और कब खत्म हुआ? ठीक तारीख याद न हो तो महीना या त्योहार बताइए।",
  rate: "एक दिन के कितने रुपये तय हुए थे? अगर रोज़ का हिसाब नहीं था, तो बताइए।",
  days: "कुल कितने दिन काम किया था?",
  paid: "अब तक कुल कितने रुपये मिले? अलग-अलग बार मिले हों तो रकम बताइए।",
  deduction:
    "क्या ठेकेदार ने पैसा काटने की बात कही? जितना याद है, बताइए। ऐसा नहीं हुआ तो “कोई कटौती नहीं” कहिए।",
};
export const englishQuestions: Record<Field, string> = {
  employer: "Who hired you? A name or a description is enough.",
  site: "Where did you work? A nearby landmark is fine.",
  period:
    "When did the work start and finish? A month or festival is fine if exact dates are unknown.",
  rate: "What was the agreed daily rate? Tell me if it was not a daily arrangement.",
  days: "How many days did you work?",
  paid: "How much have you received? You can say each payment separately.",
  deduction:
    "Was any deduction proposed? Say the amount, reason and whether you agree. Or say no deduction.",
};
export function newCase(): Case {
  return {
    id: crypto.randomUUID(),
    created: new Date().toISOString(),
    revision: 0,
    approvedRevision: null,
    facts: Object.fromEntries(
      fields.map((f) => [f, { value: null, status: "draft", sources: [] }]),
    ) as unknown as Record<Field, Fact>,
    turns: [],
    history: [],
    attachments: [],
    fictional: false,
  };
}
const units: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
  shunya: 0,
  ek: 1,
  do: 2,
  teen: 3,
  char: 4,
  chaar: 4,
  panch: 5,
  paanch: 5,
  chhe: 6,
  che: 6,
  saat: 7,
  aath: 8,
  nau: 9,
  das: 10,
  gyarah: 11,
  barah: 12,
  terah: 13,
  chaudah: 14,
  pandrah: 15,
  solah: 16,
  satrah: 17,
  atharah: 18,
  unnis: 19,
  bees: 20,
  ikkis: 21,
  baais: 22,
  bais: 22,
  teis: 23,
  chaubis: 24,
  pachis: 25,
  chhabbis: 26,
  sattais: 27,
  atthais: 28,
  untis: 29,
  tis: 30,
  tees: 30,
  chalis: 40,
  pachas: 50,
  saath: 60,
  sattar: 70,
  assi: 80,
  nabbe: 90,
  शून्य: 0,
  एक: 1,
  दो: 2,
  तीन: 3,
  चार: 4,
  पांच: 5,
  पाँच: 5,
  छह: 6,
  सात: 7,
  आठ: 8,
  नौ: 9,
  दस: 10,
  ग्यारह: 11,
  बारह: 12,
  तेरह: 13,
  चौदह: 14,
  पंद्रह: 15,
  पन्द्रह: 15,
  सोलह: 16,
  सत्रह: 17,
  अठारह: 18,
  उन्नीस: 19,
  बीस: 20,
  इक्कीस: 21,
  बाईस: 22,
  बाइस: 22,
  तेईस: 23,
  चौबीस: 24,
  पच्चीस: 25,
  छब्बीस: 26,
  सत्ताईस: 27,
  अट्ठाईस: 28,
  उनतीस: 29,
  तीस: 30,
  चालीस: 40,
  पचास: 50,
  साठ: 60,
  सत्तर: 70,
  अस्सी: 80,
  नब्बे: 90,
};
const scales: Record<string, number> = {
  hundred: 100,
  thousand: 1000,
  lakh: 100000,
  sau: 100,
  hazar: 1000,
  hazaar: 1000,
  सौ: 100,
  हजार: 1000,
  हज़ार: 1000,
  लाख: 100000,
};
Object.assign(units, {
  इकतीस: 31,
  बत्तीस: 32,
  तैंतीस: 33,
  चौंतीस: 34,
  पैंतीस: 35,
  छत्तीस: 36,
  सैंतीस: 37,
  अड़तीस: 38,
  उनतालीस: 39,
  इकतालीस: 41,
  बयालीस: 42,
  तैंतालीस: 43,
  चवालीस: 44,
  पैंतालीस: 45,
  छियालीस: 46,
  सैंतालीस: 47,
  अड़तालीस: 48,
  उनचास: 49,
  इक्यावन: 51,
  बावन: 52,
  तिरपन: 53,
  चौवन: 54,
  पचपन: 55,
  छप्पन: 56,
  सत्तावन: 57,
  अट्ठावन: 58,
  उनसठ: 59,
  इकसठ: 61,
  बासठ: 62,
  तिरसठ: 63,
  चौंसठ: 64,
  पैंसठ: 65,
  छियासठ: 66,
  सड़सठ: 67,
  अड़सठ: 68,
  उनहत्तर: 69,
  इकहत्तर: 71,
  बहत्तर: 72,
  तिहत्तर: 73,
  चौहत्तर: 74,
  पचहत्तर: 75,
  छिहत्तर: 76,
  सतहत्तर: 77,
  अठहत्तर: 78,
  उनासी: 79,
  इक्यासी: 81,
  बयासी: 82,
  तिरासी: 83,
  चौरासी: 84,
  पचासी: 85,
  छियासी: 86,
  सत्तासी: 87,
  अट्ठासी: 88,
  नवासी: 89,
  इक्यानवे: 91,
  बानवे: 92,
  तिरानवे: 93,
  चौरानवे: 94,
  पंचानवे: 95,
  छियानवे: 96,
  सत्तानवे: 97,
  अट्ठानवे: 98,
  निन्यानवे: 99,
});
const numericFillers = new Set(
  "i me my worked work was were is are have has had did do got get received paid payment payments rate daily per day days rupee rupees rs inr total only then first second and or but not no correct actually it the a an at for of so far to as mujhe mere mera maine main kaam kiya kiye hua hue mile mila mili rupaye rupay rupya rupe paise ab abhi tak aur phir pehle nahi na ki lekin roz din rate kul रोज रोज़ दिन काम किया किये किए मैंने मैं मुझे मेरा मेरी मेरे को का की के यह वो है हैं था थे थी हुए हुआ अब अभी तक कुल सिर्फ़ सिर्फ और फिर पहले लेकिन नहीं ना रुपये रुपए रूपये रुपया रूपया पैसा पैसे मिला मिले मिली गया गई दिए दिया सही".split(
    " ",
  ),
);
function hasUnsupportedNumericWords(t: string) {
  return normalize(t)
    .split(" ")
    .some(
      (w) =>
        !/^\d+$/.test(w) &&
        !(w in units) &&
        !(w in scales) &&
        !numericFillers.has(w),
    );
}
// Non-numeric context and currency spellings heard in Hindi/Hinglish answers.
// Never add fuzzy matches for number words (for example साथ must not become सात).
for (const word of [
  "रुपे",
  "रूपे",
  "रुपय",
  "तय",
  "तै",
  "डेली",
  "रेट",
  "construction",
  "site",
  "साइट",
  "कंस्ट्रक्शन",
  "कन्स्ट्रक्शन",
  "पर",
])
  numericFillers.add(word);
export function normalize(t: string): string {
  return t
    .toLowerCase()
    .replace(/[०-९]/g, (d) => String("०१२३४५६७८९".indexOf(d)))
    .replace(/(\d),(?=\d)/g, "$1")
    .replace(/[₹.,!?।:;]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
export function numbers(text: string): number[] {
  const tokens = normalize(text).split(" "),
    out: number[] = [];
  let chunk = 0,
    total = 0,
    active = false;
  const flush = () => {
    if (active) out.push(total + chunk);
    chunk = 0;
    total = 0;
    active = false;
  };
  tokens.forEach((t, i) => {
    const n = /^\d+(?:\.\d+)?$/.test(t) ? Number(t) : units[t];
    if (n !== undefined) {
      const previous = tokens[i - 1],
        prev = units[previous];
      const englishTens =
        /^(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)$/.test(
          previous || "",
        );
      const adjacentNumber =
        previous !== undefined &&
        (/^\d+$/.test(previous) || prev !== undefined);
      if (
        active &&
        chunk > 0 &&
        ((adjacentNumber && !(englishTens && n < 10 && n > 0)) ||
          n >= 100 ||
          (scales[tokens[i + 1]] === 100 && chunk >= 100))
      )
        flush();
      chunk += n;
      active = true;
    } else if (scales[t]) {
      const v = scales[t];
      if (v >= 1000) {
        total += (chunk || 1) * v;
        chunk = 0;
      } else chunk = (chunk || 1) * v;
      active = true;
    } else if (
      t === "and" &&
      tokens[i + 1] in units &&
      active &&
      (chunk >= 100 || total >= 1000) &&
      !scales[tokens[i + 2]]
    ) {
    } else flush();
  });
  flush();
  return out;
}
export function isUnknown(t: string) {
  return /pata nahi|yaad nahi|malum nahi|don't know|do not know|not sure|skip|छोड़|छोड|पता नहीं|याद नहीं|मालूम नहीं/i.test(
    t,
  );
}
export function isYes(t: string) {
  if (t.includes("?")) return false;
  return /^(haan|han|ha|yes|correct|right|sahi|theek|हाँ|हां|सही|ठीक)( सही है| sahi hai| correct| ठीक है| सही| hai)?[.!।]?$/i.test(
    normalize(t),
  );
}
export function isNo(t: string) {
  return /^(no|no that is not correct|no that is wrong|not correct|nahi|नहीं|नही|नहीं यह सही नहीं है|नहीं यह सही नहीं|सही नहीं है|गलत है|नहीं मंजूर नहीं है|नहीं मंज़ूर नहीं है)$/i.test(
    normalize(t),
  );
}
export function isApproval(t: string) {
  if (t.includes("?")) return false;
  return /^(approve|i approve|approve this account|मंजूर है|मंज़ूर है|मंजूर|मंज़ूर|स्वीकार है)[.!।]?$/i.test(
    normalize(t),
  );
}
export function format(value: string | number | null, f?: Field) {
  return value === null
    ? "Unknown / पता नहीं"
    : typeof value === "number"
      ? f === "days"
        ? `${value} दिन / days`
        : `₹${value.toLocaleString("en-IN")}`
      : value;
}
export type Parsed = {
  value: string | number | null;
  unknown?: boolean;
  error?: string;
};
export function parseAnswer(field: Field, text: string): Parsed {
  if (isUnknown(text)) return { value: null, unknown: true };
  if (["employer", "site", "period", "deduction"].includes(field))
    return { value: text.trim() };
  // "One day" is a rate unit, not a second proposed wage. Only strip the unit
  // when answering the daily-rate question; day-count answers keep their one.
  if (field === "rate")
    text = text.replace(/\b(?:one|1)\s+day\b|एक\s+दिन(?=\s|$)/gi, " ").trim();
  if (
    field === "rate" &&
    /month|monthly|contract|lump|महीन|ठेका|कुल काम|piece|overtime|घंटे/i.test(
      text,
    )
  )
    return {
      value: null,
      error:
        "यह रोज़ की मज़दूरी का सीधा हिसाब नहीं है। इसे मानव समीक्षक के लिए “पता नहीं” रख सकते हैं। / This arrangement needs human review.",
    };
  if (
    /आधा|half|decimal|point|दशमलव|पॉइंट|डेढ़|ढाई|साढ़े|साढे|करीब|लगभग|about|around|शायद|shayad|\d\.\d/i.test(
      text,
    )
  )
    return {
      value: null,
      error:
        "यह अंक लगभग या दशमलव में है। इस प्रोटोटाइप में सही पूरे अंक बताइए, वरना “पता नहीं” कहिए। / Uncertain or fractional figures need human review.",
    };
  if (
    field === "paid" &&
    /\b(on|times|twice|january|february|march|april|may|june|july|august|september|october|november|december)\b|तारीख|बार|जनवरी|फरवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|अक्टूबर|नवंबर|दिसंबर|\d{1,2}[/-]\d{1,2}/i.test(
      text,
    )
  )
    return {
      value: null,
      error:
        "सिर्फ मिली हुई रकम बोलिए। तारीख या कितनी बार, अभी मत जोड़िए। / Say just the payment amounts, without dates or counts.",
    };
  if (
    field === "paid" &&
    /\b(total|kul)\b|कुल/i.test(text) &&
    numbers(text).length > 1
  )
    return {
      value: null,
      error:
        "अलग रकम और कुल साथ सुनाई दिए। सिर्फ कुल मिली रकम बोलिए। / Say only the total received, to avoid double counting.",
    };
  if (hasUnsupportedNumericWords(text))
    return {
      value: null,
      error:
        "इस जवाब के कुछ शब्द साफ़ नहीं समझे। सिर्फ अंक बोलिए, जैसे “सात सौ”। / Say just the number, or leave it unknown.",
    };
  const ns = numbers(text);
  if (/nahi|not|नहीं/i.test(text) && ns.length > 1 && new Set(ns).size === 1)
    return {
      value: null,
      error:
        "एक ही अंक सही और गलत दोनों सुनाई दिया। सिर्फ सही अंक फिर बोलिए। / The same number was both accepted and rejected. Please repeat only the correct number.",
    };
  if (/\d\s+\d/.test(normalize(text)))
    return {
      value: null,
      error:
        "दो अंक बिना जोड़ के सुनाई दिए। सिर्फ सही अंक बोलिए। / Say one clear number, or separate payment amounts with “and”.",
    };
  if (
    field === "paid" &&
    ns.length > 1 &&
    !/\band\b|\bthen\b|\baur\b|और|फिर/i.test(text)
  )
    return {
      value: null,
      error:
        "अलग रकम साफ़ नहीं हुईं। सिर्फ कुल मिली रकम बोलिए। / Say only the total received.",
    };
  if (!ns.length)
    return {
      value: null,
      error:
        "अंक साफ़ नहीं समझ आया। छोटी बात में फिर बोलिए, जैसे “सात सौ रुपये”। / Please repeat just the number.",
    };
  let value: number;
  if (/nahi|not|नहीं/i.test(text) && ns.length === 1)
    return {
      value: null,
      error:
        "आपने एक अंक को गलत बताया। सिर्फ सही अंक बोलिए। / Say the correct number, not the rejected one.",
    };
  if (field === "paid" && /nahi|not|नहीं/i.test(text) && ns.length > 1)
    return {
      value: null,
      error:
        "पुरानी और सही रकम साथ सुनाई दी। सिर्फ सही कुल मिली रकम बोलिए। / Say only the corrected total payment.",
    };
  if (field === "paid") value = ns.reduce((a, b) => a + b, 0);
  else if (ns.length === 1) value = ns[0];
  else if (
    field === "days" &&
    /\bi\s+(?:have\s+)?(?:worked|work)\b/i.test(text) &&
    /\bnot\b/i.test(text)
  ) {
    const [before, after] = text.split(/\bnot\b/i);
    const accepted = numbers(before),
      rejected = numbers(after || "");
    if (
      accepted.length !== 1 ||
      rejected.length !== 1 ||
      text.split(/\bnot\b/i).length !== 2
    )
      return {
        value: null,
        error: "सिर्फ सही दिन बताइए। / Say only the correct number of days.",
      };
    value = accepted[0];
  } else if (/nahi|नहीं/i.test(text)) {
    const after = text.split(/nahi|नहीं/i).pop() || "";
    const corrected = numbers(after);
    if (corrected.length === 1) value = corrected[0];
    else
      return {
        value: null,
        error:
          "दो अंक सुनाई दिए। सिर्फ सही अंक बोलिए। / Say only the correct number.",
      };
  } else
    return {
      value: null,
      error:
        "एक से ज़्यादा अंक सुनाई दिए। सिर्फ इस सवाल का अंक बोलिए। / Say one number for this question.",
    };
  if (
    !Number.isSafeInteger(value) ||
    value < 0 ||
    value > 10000000 ||
    (field === "days" && value > 1000)
  )
    return {
      value: null,
      error: "अंक दोबारा जाँचिए। / Please check that number.",
    };
  return { value };
}
export function changeFact(
  c: Case,
  field: Field,
  value: Fact["value"],
  status: Fact["status"],
  source?: string,
): Case {
  const before = c.facts[field];
  const after: Fact = {
    value,
    status,
    sources: source
      ? [...new Set([...before.sources, source])]
      : before.sources,
  };
  return {
    ...c,
    revision: c.revision + 1,
    approvedRevision: null,
    facts: { ...c.facts, [field]: after },
    history: [
      ...c.history,
      { field, before, after, at: new Date().toISOString() },
    ],
  };
}
export function addAccountTurn(c: Case, turn: Turn): Case {
  return {
    ...c,
    revision: c.revision + 1,
    approvedRevision: null,
    turns: [...c.turns, turn],
  };
}
export function calculation(c: Case) {
  const { rate, days, paid } = c.facts;
  if (
    [rate, days, paid].some(
      (f) => f.status !== "confirmed" || typeof f.value !== "number",
    )
  )
    return null;
  const gross = (rate.value as number) * (days.value as number),
    payments = paid.value as number;
  return {
    gross,
    payments,
    balance: gross - payments,
    warning:
      payments > gross
        ? "Reported payments exceed calculated daily earnings. Human review required."
        : null,
  };
}
export function canApprove(c: Case) {
  return (
    fields.every((f) => c.facts[f].status !== "draft") && c.turns.length > 0
  );
}
export function approved(c: Case) {
  return c.approvedRevision === c.revision && c.approvedRevision !== null;
}
export function correctionField(t: string): Field | null {
  if (/दिन|days?|din\b/i.test(t)) return "days";
  if (/rate|daily|रोज|दिहाड़ी|मजदूरी|मज़दूरी/i.test(t)) return "rate";
  if (/payment|paid|received|मिल|mile|mila/i.test(t)) return "paid";
  if (/deduct|काट|कटौती|kaat/i.test(t)) return "deduction";
  if (/contractor|ठेकेदार|employer|नाम/i.test(t)) return "employer";
  if (/site|जगह|स्थान/i.test(t)) return "site";
  if (/तारीख|date|month|महीन/i.test(t)) return "period";
  return null;
}
export function summaryText(c: Case): string {
  const calc = calculation(c);
  return (
    `HAQBOL · WORKER ACCOUNT FOR HUMAN REVIEW\n${c.fictional ? "FICTIONAL DEMONSTRATION\n" : ""}Case ${c.id}\nCreated ${c.created}\nRevision ${c.revision} · ${approved(c) ? "Worker approved after read-back" : "DRAFT — not approved"}\n\n` +
    fields
      .map(
        (f) =>
          `${labels[f]}: ${format(c.facts[f].value, f)} [${c.facts[f].status}]\nSource turns: ${c.facts[f].sources.join(", ") || "none"}`,
      )
      .join("\n\n") +
    `\n\nCALCULATION\n${calc ? `${c.facts.days.value} days × ₹${c.facts.rate.value} = ₹${calc.gross}; less reported payments ₹${calc.payments} = ₹${calc.balance} before any deduction. ${calc.warning || ""}` : "Unresolved. Daily rate, days and payments must be numeric and confirmed."}\nAll deductions remain separate for human review, even if the worker agrees.\n\nINFORMATION STILL NEEDED\n${
      fields
        .filter((f) => c.facts[f].status === "unknown")
        .map((f) => labels[f])
        .join("\n") ||
      "No unanswered intake fields; supporting records still need review."
    }\n\nSUPPORTING RECORDS\n${c.attachments.map((a) => `${a.name}: ${a.note || "Worker-supplied; contents not verified."}`).join("\n") || "None supplied. Ask whether attendance, payment messages, receipts or witnesses are available."}\n\nCHRONOLOGY OF ACCOUNT\n${c.turns.map((t) => `${t.at} · ${t.id} · ${t.field}: ${t.text}`).join("\n")}\n\nThis is a worker-reported account, not independent verification, a filed complaint or a legal finding. No employer has been contacted. Wage recovery depends on human follow-up. Audio files and documents in this pack have not been independently verified.\n`
  );
}
