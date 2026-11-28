import { calculation, fields, labels, type Case, type Field } from "./domain";
import { hindiNumber } from "./hindiNumbers";
export function spokenValue(
  value: string | number | null,
  field: Field,
  lang: "hi" | "en",
) {
  if (value === null)
    return lang === "hi" ? "अभी याद नहीं है" : "not known yet";
  if (typeof value === "string") return value;
  if (field === "days")
    return lang === "hi" ? `${hindiNumber(value)} दिन` : `${value} days`;
  return lang === "hi" ? `${hindiNumber(value)} रुपये` : `${value} rupees`;
}
export function confirmReply(
  field: Field,
  value: string | number | null,
  lang: "hi" | "en",
) {
  const detail = spokenValue(value, field, lang);
  if (lang === "en")
    return `I heard ${labels[field].toLowerCase()}: ${detail}. Is that right? Say “yes, correct”, or tell me what to change.`;
  if (value === null)
    return "यह बात अभी साफ़ नहीं है। इसे फिलहाल खाली रख देते हैं। ठीक है तो “हाँ, सही है” कहिए। याद आ जाए तो बता दीजिए।";
  const sentences: Record<Field, string> = {
    employer: `काम देने वाले के बारे में आपने बताया: ${detail}।`,
    site: `काम की जगह आपने यह बताई: ${detail}।`,
    period: `काम के समय के बारे में आपने कहा: ${detail}।`,
    rate: `एक दिन की मज़दूरी ${detail} तय हुई थी।`,
    days: `आपने कुल ${detail} काम किया था।`,
    paid: `आपको अब तक कुल ${detail} मिले हैं।`,
    deduction: `पैसे काटने के बारे में आपने बताया: ${detail}।`,
  };
  return `${sentences[field]} क्या यह सही है? “हाँ, सही है” कहिए, या सही बात बता दीजिए।`;
}
export function spokenSummary(c: Case, lang: "hi" | "en") {
  const v = c.facts,
    cal = calculation(c);
  if (lang === "hi")
    return `चलिए, एक बार पूरा हिसाब सुन लेते हैं। काम देने वाले के बारे में आपने बताया: ${spokenValue(v.employer.value, "employer", lang)}। काम की जगह: ${spokenValue(v.site.value, "site", lang)}। काम के समय के बारे में आपने कहा: ${spokenValue(v.period.value, "period", lang)}। ${v.rate.value === null ? "रोज़ की मज़दूरी अभी साफ़ नहीं है।" : `एक दिन की मज़दूरी ${spokenValue(v.rate.value, "rate", lang)} तय थी।`} ${v.days.value === null ? "काम के दिन अभी साफ़ नहीं हैं।" : `आपने ${spokenValue(v.days.value, "days", lang)} काम किया था।`} ${v.paid.value === null ? "कितने पैसे मिले, यह अभी साफ़ नहीं है।" : `अब तक ${spokenValue(v.paid.value, "paid", lang)} मिल चुके हैं।`} ${cal ? `${hindiNumber(v.days.value as number)} दिन की मज़दूरी, रोज़ के ${hindiNumber(v.rate.value as number)} रुपये के हिसाब से, ${hindiNumber(cal.gross)} रुपये बनती है। इसमें से मिले हुए ${hindiNumber(cal.payments)} रुपये हटाएँ, तो कटौती से पहले ${hindiNumber(cal.balance)} रुपये का हिसाब बनता है।${cal.warning ? " मिले हुए पैसे, रोज़ की मज़दूरी के हिसाब से ज़्यादा हैं। इसे किसी व्यक्ति के साथ जाँचना होगा।" : ""}` : "कुछ रकम अभी साफ़ नहीं हैं, इसलिए पूरा हिसाब नहीं निकाला है।"} पैसे काटने के बारे में आपने कहा: ${spokenValue(v.deduction.value, "deduction", lang)}। यह बात अलग रखी है। केसवर्कर आपके साथ इसे जाँच सकते हैं। सब सही है तो “मंज़ूर है” कहिए। कुछ बदलना हो, तो बता दीजिए।`;
  return `Let's check the account together. Hired by ${spokenValue(v.employer.value, "employer", lang)}. Worksite: ${spokenValue(v.site.value, "site", lang)}. Work period: ${spokenValue(v.period.value, "period", lang)}. Daily rate: ${spokenValue(v.rate.value, "rate", lang)}. Worked ${spokenValue(v.days.value, "days", lang)}. Received ${spokenValue(v.paid.value, "paid", lang)}. ${cal ? `${v.days.value} times ${v.rate.value} is ${cal.gross} rupees. Less ${cal.payments} paid, that leaves ${cal.balance} rupees before deductions.` : "Some figures are unresolved, so the calculation is incomplete."} About deductions, you said: ${spokenValue(v.deduction.value, "deduction", lang)}. We keep that separate for a person to review. If this reflects your account, say “approve”. Or tell me the detail you want to change.`;
}
export const missingFields = (c: Case) =>
  fields.filter((f) => c.facts[f].status === "unknown");
