import {
  calculation,
  fields,
  hiLabels,
  labels,
  type Case,
  type Field,
} from "./domain";
export function spokenValue(
  value: string | number | null,
  field: Field,
  lang: "hi" | "en",
) {
  if (value === null)
    return lang === "hi" ? "अभी याद नहीं है" : "not known yet";
  if (typeof value === "string") return value;
  if (field === "days") return lang === "hi" ? `${value} दिन` : `${value} days`;
  return lang === "hi" ? `${value} रुपये` : `${value} rupees`;
}
export function confirmReply(
  field: Field,
  value: string | number | null,
  lang: "hi" | "en",
) {
  const detail = spokenValue(value, field, lang);
  return lang === "hi"
    ? `मैंने यह सुना। ${hiLabels[field]}: ${detail}। सही है तो “हाँ, सही है” कहिए। कुछ बदलना हो तो सही बात बताइए।`
    : `I heard ${labels[field].toLowerCase()}: ${detail}. Is that right? Say “yes, correct”, or tell me what to change.`;
}
export function spokenSummary(c: Case, lang: "hi" | "en") {
  const v = c.facts,
    cal = calculation(c);
  if (lang === "hi")
    return `अब एक बार साथ में हिसाब जाँचते हैं। काम देने वाले: ${spokenValue(v.employer.value, "employer", lang)}। जगह: ${spokenValue(v.site.value, "site", lang)}। काम का समय: ${spokenValue(v.period.value, "period", lang)}। रोज़ के ${spokenValue(v.rate.value, "rate", lang)}। काम के ${spokenValue(v.days.value, "days", lang)}। अब तक ${spokenValue(v.paid.value, "paid", lang)} मिले। ${cal ? `${v.days.value} दिन के, रोज़ ${v.rate.value} रुपये से ${cal.gross} रुपये बनते हैं। ${cal.payments} रुपये मिले हैं। कटौती से पहले ${cal.balance} रुपये का हिसाब है।` : "कुछ रकम अभी साफ़ नहीं हैं, इसलिए पूरा हिसाब नहीं निकाला है।"} कटौती के बारे में आपने कहा: ${spokenValue(v.deduction.value, "deduction", lang)}। इसे हिसाब से अलग रखा है, ताकि कोई व्यक्ति जाँच सके। यह आपकी बात सही बता रहा है तो “मंज़ूर है” कहिए। कुछ बदलना हो तो उस बात का नाम बोलिए।`;
  return `Let's check the account together. Hired by ${spokenValue(v.employer.value, "employer", lang)}. Worksite: ${spokenValue(v.site.value, "site", lang)}. Work period: ${spokenValue(v.period.value, "period", lang)}. Daily rate: ${spokenValue(v.rate.value, "rate", lang)}. Worked ${spokenValue(v.days.value, "days", lang)}. Received ${spokenValue(v.paid.value, "paid", lang)}. ${cal ? `${v.days.value} times ${v.rate.value} is ${cal.gross} rupees. Less ${cal.payments} paid, that leaves ${cal.balance} rupees before deductions.` : "Some figures are unresolved, so the calculation is incomplete."} About deductions, you said: ${spokenValue(v.deduction.value, "deduction", lang)}. We keep that separate for a person to review. If this reflects your account, say “approve”. Or tell me the detail you want to change.`;
}
export const missingFields = (c: Case) =>
  fields.filter((f) => c.facts[f].status === "unknown");
