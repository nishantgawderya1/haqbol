import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Mic,
  Square,
  Volume2,
  Check,
  ArrowLeft,
  Download,
  FileText,
  ShieldCheck,
  RotateCcw,
  Upload,
  Headphones,
  AlertCircle,
  MessageCircle,
  ChevronRight,
  Trash2,
} from "lucide-react";
import {
  fields,
  labels,
  hiLabels,
  questions,
  englishQuestions,
  newCase,
  parseAnswer,
  changeFact,
  addAccountTurn,
  calculation,
  format,
  isYes,
  isApproval,
  correctionField,
  canApprove,
  approved,
  summaryText,
  type Case,
  type Field,
  type Turn,
} from "./domain";
import { saveCase, loadCase, clearCase, putFile, getFile } from "./storage";
import { exportPack, download } from "./export";
import "./style.css";

type Screen = "home" | "talk" | "review" | "caseworker";
type Pending = {
  field: Field;
  value: string | number | null;
  source?: string;
  unknown?: boolean;
};
const uid = () => crypto.randomUUID();
const welcome =
  "नमस्ते। आप अपने काम और रुके हुए पैसों के बारे में बताइए। जैसे याद है, वैसे बोलिए। बाद में एक-एक बात जाँचेंगे।";
function App() {
  const [c, setC] = useState<Case>(() => loadCase() || newCase());
  const [screen, setScreen] = useState<Screen>("home");
  const [lang, setLang] = useState<"hi" | "en">("hi");
  const [consent, setConsent] = useState(false);
  const [step, setStep] = useState(-1);
  const [pending, setPending] = useState<Pending | null>(null);
  const [readRevision, setReadRevision] = useState<number | null>(null);
  const [reply, setReply] = useState(welcome);
  const [heard, setHeard] = useState("");
  const [draft, setDraft] = useState("");
  const [showText, setShowText] = useState(false);
  const [health, setHealth] = useState<{ status: string; error?: string }>({
    status: "connecting",
  });
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState("");
  const [failures, setFailures] = useState(0);
  const [uploadNote, setUploadNote] = useState("");
  const recorder = useRef<MediaRecorder | null>(null),
    stream = useRef<MediaStream | null>(null),
    audio = useRef<HTMLAudioElement | null>(null),
    timer = useRef<number | undefined>(undefined);
  const cRef = useRef(c);
  const returnToReview = useRef(false);
  const speechRequest = useRef(0);
  cRef.current = c;
  const calc = calculation(c);
  useEffect(() => {
    try {
      saveCase(c);
    } catch {
      setError(
        "This browser could not save the draft. Download an approved pack before closing.",
      );
    }
  }, [c]);
  useEffect(() => {
    let alive = true;
    const poll = async () => {
      try {
        const r = await fetch("/api/health");
        if (!r.ok) throw Error();
        const h = await r.json();
        if (alive) setHealth(h.speech);
      } catch {
        if (alive)
          setHealth({
            status: "error",
            error:
              "Speech server is unavailable. Start Docker Compose, then retry.",
          });
      }
    };
    void poll();
    const i = setInterval(poll, 5000);
    return () => {
      alive = false;
      clearInterval(i);
    };
  }, []);
  useEffect(
    () => () => {
      stream.current?.getTracks().forEach((t) => t.stop());
      window.speechSynthesis?.cancel();
      audio.current?.pause();
      clearTimeout(timer.current);
    },
    [],
  );
  const commit = (next: Case) => {
    cRef.current = next;
    setC(next);
  };
  function stopSpeaking() {
    speechRequest.current++;
    window.speechSynthesis?.cancel();
    audio.current?.pause();
    setSpeaking(false);
  }
  async function speak(text: string) {
    stopSpeaking();
    const request = speechRequest.current;
    setSpeaking(true);
    const voices = window.speechSynthesis?.getVoices() || [];
    const voice = voices.find(
      (v) => v.localService && v.lang.startsWith(lang === "hi" ? "hi" : "en"),
    );
    if (voice) {
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice;
      u.rate = 0.87;
      u.onend = () => setSpeaking(false);
      u.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(u);
      return;
    }
    try {
      const r = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, language: lang }),
      });
      if (!r.ok) throw Error();
      const url = URL.createObjectURL(await r.blob());
      if (request !== speechRequest.current) {
        URL.revokeObjectURL(url);
        return;
      }
      const a = new Audio(url);
      audio.current = a;
      a.onended = () => {
        URL.revokeObjectURL(url);
        setSpeaking(false);
      };
      await a.play();
    } catch {
      if (request !== speechRequest.current) return;
      setSpeaking(false);
      setError(
        "Audio playback is unavailable. Ask a trusted helper to read this reply; no data was changed.",
      );
    }
  }
  function say(text: string) {
    setReply(text);
    void speak(text);
  }
  function ask(index: number, next: Case = cRef.current) {
    setPending(null);
    setStep(index);
    if (index >= fields.length) {
      setScreen("review");
      readSummary(next);
      return;
    }
    const f = fields[index],
      fact = next.facts[f];
    if (fact.value !== null && fact.status === "draft") {
      setPending({ field: f, value: fact.value, source: fact.sources.at(-1) });
      say(
        lang === "hi"
          ? `${hiLabels[f]}: ${format(fact.value, f)}। क्या यह सही है? “हाँ” कहिए या सही बात बताइए।`
          : `${labels[f]}: ${format(fact.value, f)}. Is that correct? Say yes or the correct detail.`,
      );
    } else say(lang === "hi" ? questions[f] : englishQuestions[f]);
  }
  function readSummary(next = cRef.current) {
    setReadRevision(next.revision);
    const v = next.facts,
      cal = calculation(next);
    const words =
      lang === "hi"
        ? `आपकी बात यह है। काम किसने दिया: ${format(v.employer.value)}। जगह: ${format(v.site.value)}। समय: ${format(v.period.value)}। रोज़ की मज़दूरी: ${format(v.rate.value, "rate")}। दिन: ${format(v.days.value, "days")}। मिले पैसे: ${format(v.paid.value, "paid")}। कटौती की बात: ${format(v.deduction.value)}। ${cal ? `${v.days.value} दिन, रोज़ ${v.rate.value} रुपये, कुल ${cal.gross} रुपये। ${cal.payments} रुपये मिले। कटौती से पहले ${cal.balance} रुपये का हिसाब बनता है।` : "रकम का हिसाब अभी पूरा नहीं है।"} कटौती अलग रखी गई है। सही है तो “मंज़ूर है” कहिए। कुछ गलत है तो उस बात का नाम और सही बात बोलिए।`
        : `Your account. Hired by ${format(v.employer.value)}. Worksite ${format(v.site.value)}. Work period ${format(v.period.value)}. Daily rate ${format(v.rate.value, "rate")}. Days ${format(v.days.value, "days")}. Payments ${format(v.paid.value, "paid")}. Deduction: ${format(v.deduction.value)}. ${cal ? `${v.days.value} times ${v.rate.value} is ${cal.gross}. Minus ${cal.payments} paid leaves ${cal.balance}, before deductions.` : "The calculation is unresolved."} Deductions are kept separate for review. Say approve if this reflects your account, or say the field and correction.`;
    say(words);
  }
  function addTurn(
    text: string,
    audioKey?: string,
  ): { next: Case; turn: Turn } {
    const turn: Turn = {
      id: uid(),
      text,
      at: new Date().toISOString(),
      field:
        screen === "review"
          ? "review"
          : step < 0
            ? "story"
            : fields[Math.min(step, 6)],
      audio: audioKey,
    };
    const next = addAccountTurn(cRef.current, turn);
    commit(next);
    return { next, turn };
  }
  function receive(text: string, audioKey?: string) {
    text = text.trim();
    if (!text) return;
    setHeard(text);
    setError("");
    if (/^(repeat|again|दोबारा|फिर से|फिर बोल|दोहराओ)/i.test(text)) {
      void speak(reply);
      return;
    }
    if (/^(pause|रुको|रुकिए|बस)/i.test(text)) {
      stopSpeaking();
      return;
    }
    if (
      /सारांश|read summary|summary|सुनाओ/i.test(text) &&
      screen === "review"
    ) {
      readSummary();
      return;
    }
    if (
      /download|export|डाउनलोड|पैक बनाओ/i.test(text) &&
      approved(cRef.current)
    ) {
      void handleExport();
      return;
    }
    if (screen === "review" && isApproval(text)) {
      if (!canApprove(cRef.current) || readRevision !== cRef.current.revision) {
        readSummary();
        return;
      }
      const { next } = addTurn(text, audioKey);
      commit({ ...next, approvedRevision: next.revision });
      say(
        lang === "hi"
          ? "आपने इस सारांश को मंज़ूर किया। अपने पास रखने के लिए “पैक बनाओ” कहिए। किसी को अपने आप नहीं भेजा जाएगा।"
          : "You approved this account. Say download to save the case pack. It is not sent to anyone.",
      );
      return;
    }
    const { next, turn } = addTurn(text, audioKey);
    if (screen === "review") {
      const f = correctionField(text);
      if (!f) {
        say(
          lang === "hi"
            ? "कौन सी बात बदलनी है? जैसे “दिन बदलो” या “मिले पैसे बदलो” कहिए।"
            : "Say which detail to change, for example change days or change payments.",
        );
        return;
      }
      setScreen("talk");
      returnToReview.current = true;
      const i = fields.indexOf(f);
      setStep(i);
      if (
        /बदलो|change|edit/i.test(text) &&
        !/[0-9०-९]/.test(text) &&
        !numbersMentioned(text)
      ) {
        ask(i, next);
        return;
      }
      propose(f, text, turn.id, next);
      return;
    }
    if (step < 0) {
      ask(0, next);
      return;
    }
    if (pending && isYes(text)) {
      const updated = changeFact(
        next,
        pending.field,
        pending.value,
        pending.unknown ? "unknown" : "confirmed",
        pending.source || turn.id,
      );
      commit(updated);
      setFailures(0);
      if (returnToReview.current) {
        returnToReview.current = false;
        setScreen("review");
        setPending(null);
        readSummary(updated);
      } else ask(step + 1, updated);
      return;
    }
    propose(fields[step], text, turn.id, next);
  }
  function propose(f: Field, text: string, source: string, next: Case) {
    const result = parseAnswer(f, text);
    if (result.error) {
      const n = failures + 1;
      setFailures(n);
      const message =
        result.error +
        (n >= 2
          ? " “पता नहीं” कहकर छोड़ सकते हैं या भरोसेमंद व्यक्ति की मदद ले सकते हैं। / Leave it unknown or ask a trusted helper."
          : "");
      setError(message);
      say(message);
      return;
    }
    setFailures(0);
    const updated = changeFact(next, f, result.value, "draft", source);
    commit(updated);
    setPending({
      field: f,
      value: result.value,
      source,
      unknown: result.unknown,
    });
    say(
      lang === "hi"
        ? `${hiLabels[f]}: ${format(result.value, f)}। ${result.unknown ? "इसे अभी पता नहीं रखेंगे। " : ""}क्या यह सही है? “हाँ” कहिए या सही बात बताइए।`
        : `${labels[f]}: ${format(result.value, f)}. ${result.unknown ? "We will leave this unknown. " : ""}Is that correct? Say yes or correct me.`,
    );
  }
  function numbersMentioned(t: string) {
    return /एक|दो|तीन|चार|पांच|सात|आठ|नौ|बीस|बाईस|सौ|हजार|twenty|seven|bees|bais|baais|sau/i.test(
      t,
    );
  }
  async function handleExport() {
    try {
      const result = await exportPack(cRef.current);
      if (result.missing.length) {
        setError(
          "Incomplete media pack: some locally saved source files are missing. A warning and manifest are included.",
        );
        say(
          lang === "hi"
            ? "पैक में कुछ पुरानी आवाज़ की फ़ाइलें नहीं मिलीं। अंदर चेतावनी दी है। इसे पूरी रिकॉर्डिंग वाला पैक मत मानिए।"
            : "Some source files are missing. The downloaded pack is explicitly marked incomplete.",
        );
      } else
        say(
          lang === "hi"
            ? "पैक आपके फ़ोन या कंप्यूटर में डाउनलोड हुआ। साझा करना आपका फैसला है।"
            : "The pack has been downloaded to this device. You decide whether to share it.",
        );
    } catch (e) {
      setError(String(e));
    }
  }
  async function transcribe(blob: Blob, name = "recording.webm") {
    if (!consent) {
      setScreen("home");
      setError(
        "Please listen to the explanation and give voice-processing consent before recording or uploading audio.",
      );
      return;
    }
    setBusy(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", blob, name);
      fd.append("language", lang);
      const r = await fetch("/api/transcribe", { method: "POST", body: fd });
      const result = await r.json();
      if (!r.ok) throw Error(result.detail || "Speech was not understood.");
      const key = uid();
      await putFile(key, blob);
      receive(result.text, key);
    } catch (e) {
      const n = failures + 1;
      setFailures(n);
      const m =
        lang === "hi"
          ? `आवाज़ साफ़ नहीं समझ आई। ${n >= 2 ? "इसे “पता नहीं” छोड़ सकते हैं या किसी भरोसेमंद व्यक्ति की मदद ले सकते हैं।" : "पास आकर छोटी बात फिर बोलिए।"} कोई बात अपने आप नहीं भरी गई।`
          : `Speech was not clear. ${n >= 2 ? "You can leave this unknown or ask a trusted helper." : "Move closer and try a short answer."} Nothing was filled in.`;
      setError(`${m} ${e instanceof Error ? e.message : ""}`);
      say(m);
    } finally {
      setBusy(false);
    }
  }
  async function toggleRecording() {
    if (!consent) {
      setScreen("home");
      setError(
        "Please give voice-processing consent before using the microphone.",
      );
      return;
    }
    if (recording) {
      recorder.current?.stop();
      clearTimeout(timer.current);
      return;
    }
    stopSpeaking();
    setError("");
    if (health.status !== "ready") {
      say(
        lang === "hi"
          ? "आवाज़ पहचानने वाला मॉडल अभी तैयार नहीं है। ऊपर की स्थिति देखिए और फिर कोशिश कीजिए।"
          : "The speech model is not ready. Check the status and retry.",
      );
      return;
    }
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      stream.current = media;
      const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find(
        (t) => MediaRecorder.isTypeSupported(t),
      );
      const r = new MediaRecorder(media, type ? { mimeType: type } : undefined);
      recorder.current = r;
      const chunks: BlobPart[] = [];
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      r.onstop = () => {
        setRecording(false);
        media.getTracks().forEach((t) => t.stop());
        void transcribe(
          new Blob(chunks, { type: r.mimeType }),
          r.mimeType.includes("mp4") ? "recording.m4a" : "recording.webm",
        );
      };
      r.start();
      setRecording(true);
      timer.current = window.setTimeout(
        () => r.state === "recording" && r.stop(),
        60000,
      );
    } catch {
      setError(
        lang === "hi"
          ? "माइक नहीं खुला। ब्राउज़र में माइक की अनुमति दीजिए। आवाज़ की फ़ाइल भी चुन सकते हैं, या भरोसेमंद सहायक ले सकते हैं।"
          : "Microphone permission is unavailable. Allow it in the browser, upload audio, or ask a trusted helper.",
      );
    }
  }
  function start() {
    if (!consent) return;
    setScreen("talk");
    setStep(-1);
    say(
      lang === "hi"
        ? welcome
        : "Tell me about the work and unpaid wages, in your own words. We will check each detail together.",
    );
  }
  async function playTurn(t: Turn) {
    if (!t.audio) return;
    const b = await getFile(t.audio);
    if (b) {
      stopSpeaking();
      const u = URL.createObjectURL(b);
      const a = new Audio(u);
      audio.current = a;
      a.onended = () => URL.revokeObjectURL(u);
      await a.play();
    } else setError("Original audio is unavailable in this browser.");
  }
  async function attach(file: File) {
    const id = uid();
    await putFile(id, file);
    commit({
      ...cRef.current,
      revision: cRef.current.revision + 1,
      approvedRevision: null,
      attachments: [
        ...cRef.current.attachments,
        {
          id,
          name: file.name,
          type: file.type,
          note:
            uploadNote ||
            "Worker-supplied record. Contents have not been verified.",
        },
      ],
    });
    setUploadNote("");
  }
  const statusLabel =
    health.status === "ready"
      ? "Local speech ready"
      : health.status === "loading"
        ? "Loading public speech model…"
        : health.status === "connecting"
          ? "Connecting to speech service…"
          : "Speech needs attention";
  return (
    <div className="app-shell">
      <header>
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            setScreen("home");
            stopSpeaking();
          }}
        >
          <span className="brand-mark">
            <MessageCircle size={23} />
          </span>
          <span>
            Haq<span className="brand-light">Bol</span>
            <small>YOUR WORK. YOUR ACCOUNT.</small>
          </span>
        </a>
        <nav>
          <button
            className={screen === "caseworker" ? "nav active" : "nav"}
            onClick={() => setScreen("caseworker")}
          >
            <FileText size={17} /> Caseworker view
          </button>
          <span className="prototype">WORKING PROTOTYPE</span>
        </nav>
      </header>
      <div className="service-bar">
        <span
          className={"status-dot " + (health.status === "ready" ? "ready" : "")}
        />
        <span>{statusLabel}</span>
        <span className="service-detail">
          No API key · audio processed on this server
        </span>
        {health.status === "error" && (
          <button
            onClick={() => void fetch("/api/model/retry", { method: "POST" })}
          >
            Retry model
          </button>
        )}
      </div>
      {health.error && (
        <div className="service-error">
          {health.error} The screen works while speech is unavailable. First
          launch needs internet to download the model.
        </div>
      )}
      {error && (
        <div className="error" role="alert">
          <AlertCircle size={20} />
          <span>{error}</span>
          <button onClick={() => setError("")} aria-label="Dismiss error">
            ×
          </button>
        </div>
      )}
      {screen === "home" ? (
        <main className="home">
          <div className="intro">
            <span className="eyebrow">
              FOR A WORKER SEEKING HELP WITH UNPAID WAGES
            </span>
            <h1>
              आपकी मेहनत।
              <br />
              <em>आपकी बात।</em>
            </h1>
            <p className="lead">
              Tell your story. We’ll help you check the details.
            </p>
            <p>
              Speak in Hindi, English or a mix of both. One short question at a
              time. You do not need to read, write or calculate.
            </p>
            <div className="language">
              <button
                className={lang === "hi" ? "selected" : ""}
                onClick={() => setLang("hi")}
              >
                हिन्दी + English
              </button>
              <button
                className={lang === "en" ? "selected" : ""}
                onClick={() => setLang("en")}
              >
                English
              </button>
            </div>
            <button
              className="listen-link"
              onClick={() =>
                void speak(
                  lang === "hi"
                    ? "यह आपके रुके हुए पैसों की बात तैयार करने में मदद करेगा। आवाज़ यहाँ सर्वर पर समझी जाएगी और रिकॉर्डिंग इस ब्राउज़र में रहेगी। किसी को अपने आप नहीं भेजेंगे। आप कभी भी रुक सकते हैं।"
                    : "This helps prepare your account of unpaid wages. Audio is processed on this server and kept in this browser. Nothing is automatically sent. You can stop at any time.",
                )
              }
            >
              <Volume2 size={19} /> यह कैसे काम करता है? सुनिए / Listen
            </button>
          </div>
          <section className="start-panel">
            <div className="panel-icon">
              <Mic size={31} />
            </div>
            <h2>Let’s prepare your account</h2>
            <p className="hi">अपने काम और पैसों की बात तैयार करें</p>
            <ol className="steps">
              <li>
                <span>1</span>Tell us what happened
              </li>
              <li>
                <span>2</span>Hear and correct the details
              </li>
              <li>
                <span>3</span>Keep a summary for human support
              </li>
            </ol>
            <label className="consent">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />
              <span>
                I agree to process my voice on this server and save my draft and
                recordings in this browser.
                <small>आवाज़ समझने और इस ब्राउज़र में रखने की सहमति है।</small>
              </span>
            </label>
            <label className="test-consent">
              <input
                type="checkbox"
                checked={c.fictional}
                onChange={(e) =>
                  commit({
                    ...cRef.current,
                    fictional: e.target.checked,
                    revision: cRef.current.revision + 1,
                    approvedRevision: null,
                  })
                }
              />{" "}
              This account uses fictional test data.
            </label>
            <button
              className="primary start"
              disabled={!consent}
              onClick={start}
            >
              <Mic size={21} /> बोलकर शुरू करें <span>Start speaking</span>
            </button>
            {c.turns.length > 0 && (
              <button
                className="secondary full"
                onClick={() => {
                  setScreen("review");
                  readSummary();
                }}
              >
                Continue saved account · {c.id.slice(0, 8)}
              </button>
            )}
            <p className="privacy-note">
              <ShieldCheck size={16} /> No employer contact. Sharing is your
              choice.
            </p>
          </section>
          <div className="home-foot">
            <span>01 / A checked account before the next step</span>
            <span>Hindi · English · Hinglish</span>
          </div>
        </main>
      ) : (
        <main className="workspace">
          <div className="page-heading">
            <div>
              <button className="back" onClick={() => setScreen("home")}>
                <ArrowLeft size={16} /> Home
              </button>
              <span className="eyebrow">
                CASE {c.id.slice(0, 8).toUpperCase()}{" "}
                {c.fictional ? "· FICTIONAL DEMO" : ""}
              </span>
              <h1>
                {screen === "caseworker"
                  ? "A clearer starting point."
                  : screen === "review"
                    ? "Hear it. Check it. Make it yours."
                    : "एक-एक बात, साथ में।"}
              </h1>
              <p>
                {screen === "caseworker"
                  ? "A worker-reported account prepared for human review."
                  : screen === "review"
                    ? "Nothing is shared automatically. You decide when the account is ready."
                    : "Take your time. You can say “पता नहीं”, “दोबारा” or correct anything."}
              </p>
            </div>
            <div className="draft-label">
              {approved(c) ? (
                <>
                  <Check size={17} /> Worker approved · v{c.revision}
                </>
              ) : (
                <>Draft · v{c.revision}</>
              )}
            </div>
          </div>
          <div
            className={"work-grid " + (screen === "caseworker" ? "wide" : "")}
          >
            <section className="conversation">
              {screen === "caseworker" ? (
                <>
                  <div className="section-heading">
                    <span className="eyebrow">HANDOFF SUMMARY</span>
                    <ShieldCheck size={20} />
                  </div>
                  <h2>Ready for a person to review</h2>
                  <div className="callout">
                    Worker statements are unverified. Original recordings are
                    linked below. Attachments are listed separately; they do not
                    automatically prove a statement.
                  </div>
                  <pre className="summary-pre">{summaryText(c)}</pre>
                  <h3>Original account recordings</h3>
                  <div className="source-list">
                    {c.turns
                      .filter((t) => t.audio)
                      .map((t) => (
                        <button key={t.id} onClick={() => void playTurn(t)}>
                          <Headphones size={17} />
                          <span>
                            {t.field} · {t.text.slice(0, 70)}
                          </span>
                        </button>
                      ))}
                  </div>
                  <h3>Supporting records</h3>
                  <p>
                    Optional. Do not upload identity documents for this
                    prototype. No OCR or independent verification.
                  </p>
                  <input
                    className="note-input"
                    placeholder="What is this record? (optional helper note)"
                    value={uploadNote}
                    onChange={(e) => setUploadNote(e.target.value)}
                  />
                  <label className="secondary file-control">
                    <Upload size={17} /> Add a receipt or message image
                    <input
                      type="file"
                      accept="image/*,.pdf,.txt"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f && f.size < 10 * 1024 * 1024) void attach(f);
                        else if (f)
                          setError("Please choose a file below 10 MB.");
                      }}
                    />
                  </label>
                  {c.attachments.map((a) => (
                    <p key={a.id}>{a.name} · supplied, not verified</p>
                  ))}
                  <h3>Changes are kept</h3>
                  <div className="history">
                    {c.history.map((h, i) => (
                      <p key={i}>
                        {labels[h.field]}: {format(h.before.value, h.field)} →{" "}
                        {format(h.after.value, h.field)} · {h.after.status}
                      </p>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <div className="section-heading">
                    <span className="eyebrow">
                      {screen === "review"
                        ? "YOUR READ-BACK"
                        : "VOICE CONVERSATION"}
                    </span>
                    <span className="step-count">
                      {step < 0
                        ? "Your story"
                        : `${Math.min(step + 1, 7)} / 7 details`}
                    </span>
                  </div>
                  <div className="assistant-avatar">
                    <Volume2 size={24} />
                  </div>
                  <p className="assistant-reply" lang={lang}>
                    {reply}
                  </p>
                  <button
                    className="listen-link"
                    onClick={() =>
                      speaking ? stopSpeaking() : void speak(reply)
                    }
                  >
                    <Volume2 size={18} />
                    {speaking
                      ? "रोकें / Stop playback"
                      : "फिर सुनिए / Hear again"}
                  </button>
                  {heard && (
                    <div className="heard">
                      <span>WE HEARD · हमने सुना</span>
                      <p>“{heard}”</p>
                      <small>
                        This transcript can be wrong. Correct it by speaking.
                      </small>
                    </div>
                  )}
                  <div className="mic-area">
                    <div className={recording ? "wave recording" : "wave"}>
                      {[
                        12, 24, 17, 35, 48, 27, 39, 18, 29, 14, 25, 40, 20, 31,
                        13,
                      ].map((h, i) => (
                        <i
                          key={i}
                          style={{ height: h, animationDelay: `${i * 0.06}s` }}
                        />
                      ))}
                    </div>
                    <button
                      className={"mic " + (recording ? "is-recording" : "")}
                      onClick={() => void toggleRecording()}
                      disabled={busy}
                      aria-label={
                        recording ? "Stop recording" : "Start recording"
                      }
                    >
                      {busy ? (
                        <span className="spinner" />
                      ) : recording ? (
                        <Square size={28} fill="currentColor" />
                      ) : (
                        <Mic size={32} />
                      )}
                    </button>
                    <strong>
                      {busy
                        ? "समझ रहे हैं… / Transcribing"
                        : recording
                          ? "बोलिए। खत्म होने पर दबाइए।"
                          : "दबाइए और बोलिए"}
                    </strong>
                    <small>
                      {recording
                        ? "Up to 60 seconds · tap to stop"
                        : "Tap to speak · Hindi, English or both"}
                    </small>
                  </div>
                  <div className="voice-shortcuts">
                    {pending && (
                      <button
                        onClick={() =>
                          receive(lang === "hi" ? "हाँ सही है" : "yes correct")
                        }
                      >
                        <Check size={17} /> हाँ, सही है
                      </button>
                    )}
                    <button
                      onClick={() => (step < 0 ? ask(0) : receive("पता नहीं"))}
                      disabled={screen === "review"}
                    >
                      पता नहीं / Skip
                    </button>
                    <button onClick={() => void speak(reply)}>
                      <RotateCcw size={15} /> दोबारा
                    </button>
                  </div>
                  <details
                    className="helper"
                    onToggle={(e) => setShowText(e.currentTarget.open)}
                  >
                    <summary>Other ways to answer / सहायक विकल्प</summary>
                    {showText && (
                      <>
                        <label className="file-control secondary">
                          <Upload size={16} /> Upload a voice recording
                          <input
                            type="file"
                            accept="audio/*"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) void transcribe(f, f.name);
                            }}
                          />
                        </label>
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            receive(draft);
                            setDraft("");
                          }}
                        >
                          <input
                            aria-label="Helper text answer"
                            placeholder="Optional helper text. Voice is the main flow."
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                          />
                          <button type="submit">Use answer</button>
                        </form>
                        <p>
                          For permission failures or testing. Text entry is
                          optional.
                        </p>
                      </>
                    )}
                  </details>
                  {screen === "review" && (
                    <div className="approval-actions">
                      <button
                        className="secondary"
                        onClick={() => readSummary()}
                      >
                        <Volume2 size={17} /> Read full summary
                      </button>
                      <button
                        className="primary"
                        disabled={!canApprove(c) || approved(c)}
                        onClick={() => receive("approve")}
                      >
                        <Check size={18} />
                        {approved(c) ? "Approved" : "This reflects my account"}
                      </button>
                    </div>
                  )}
                </>
              )}
            </section>
            <aside className="account">
              <div className="section-heading">
                <span className="eyebrow">YOUR ACCOUNT</span>
                <span className="saved">Saved on this device</span>
              </div>
              <h2>The details, in one place.</h2>
              <p className="account-hint">
                Tap a detail to change it. Every change needs a new approval.
              </p>
              <div className="facts">
                {fields.map((f, i) => (
                  <button
                    key={f}
                    className={
                      "fact " +
                      (step === i && screen === "talk" ? "current" : "")
                    }
                    onClick={() => {
                      setScreen("talk");
                      returnToReview.current = fields.every(
                        (key) => c.facts[key].status !== "draft",
                      );
                      setStep(i);
                      setPending(null);
                      say(lang === "hi" ? questions[f] : englishQuestions[f]);
                    }}
                  >
                    <span className="fact-name">
                      {hiLabels[f]}
                      <small>{labels[f]}</small>
                    </span>
                    <span className="fact-value">
                      {c.facts[f].value === null ? (
                        <em>
                          {c.facts[f].status === "unknown"
                            ? "Unknown"
                            : "To ask"}
                        </em>
                      ) : (
                        format(c.facts[f].value, f)
                      )}
                      <small className={c.facts[f].status}>
                        {c.facts[f].status === "confirmed"
                          ? "✓ Read back & confirmed"
                          : c.facts[f].status === "unknown"
                            ? "Left unknown"
                            : "Needs confirmation"}
                      </small>
                    </span>
                  </button>
                ))}
              </div>
              <div className="balance">
                <span>BEFORE ANY DEDUCTION</span>
                <strong>
                  {calc ? `₹${calc.balance.toLocaleString("en-IN")}` : "—"}
                </strong>
                <p>
                  {calc
                    ? `${c.facts.days.value} days × ₹${c.facts.rate.value} − ₹${calc.payments.toLocaleString("en-IN")} received`
                    : "We calculate after rate, days and payments are confirmed."}
                </p>
                {calc?.warning && <p className="warning">{calc.warning}</p>}
                <small>
                  Deductions stay separate for human review. This is an
                  indicative calculation, not an award.
                </small>
              </div>
              <button
                className="secondary full"
                onClick={() => {
                  setScreen("review");
                  readSummary();
                }}
              >
                <Volume2 size={17} /> Hear & review account
                <ChevronRight size={16} />
              </button>
              <button
                className="primary full"
                disabled={!approved(c)}
                onClick={() => void handleExport()}
              >
                <Download size={18} /> Download approved case pack
              </button>
              <button
                className="plain"
                disabled={!approved(c)}
                onClick={() =>
                  download(
                    new Blob([summaryText(c)], {
                      type: "text/plain;charset=utf-8",
                    }),
                    `haqbol-summary.txt`,
                  )
                }
              >
                Download summary only
              </button>
            </aside>
          </div>
          <div className="bottom-note">
            <ShieldCheck size={17} />
            <span>
              A preparation tool for human support. No complaint filed. No
              promise of wage recovery.
            </span>
            <button
              onClick={() => {
                if (
                  confirm(
                    "Delete this draft and its locally saved recordings? Export first if you need a copy.",
                  )
                ) {
                  clearCase();
                  commit(newCase());
                  setScreen("home");
                  setConsent(false);
                  setHeard("");
                }
              }}
            >
              <Trash2 size={15} /> Delete local account
            </button>
          </div>
        </main>
      )}
      <footer>
        <span>
          HaqBol <b>·</b> A voice-first wage account
        </span>
        <span>Prototype · Hindi / English · Human review required</span>
      </footer>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
