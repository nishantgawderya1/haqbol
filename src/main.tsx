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
  Upload,
  Headphones,
  AlertCircle,
  MessageCircle,
  Trash2,
  Settings2,
  X,
  Clock3,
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
  isNo,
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
import { VoiceSettings, type VoicePreferences } from "./VoiceSettings";
import { confirmReply, spokenSummary, missingFields } from "./conversation";
import {
  beginBrowserRecognition,
  browserRecognitionAvailable,
  type BrowserRecognitionSession,
} from "./browserRecognition";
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
  "नमस्ते। मैं साथी हूँ, आपका ए आई सहायक। अपने काम और रुके हुए पैसों के बारे में बताइए। जैसे याद है, वैसे बोलिए। हम एक-एक बात साथ में जाँचेंगे।";
function App() {
  const [c, setC] = useState<Case>(() => loadCase() || newCase());
  const [screen, setScreen] = useState<Screen>("home");
  const [lang, setLang] = useState<"hi" | "en">("hi");
  const [consent, setConsent] = useState(false);
  const browserAsrAvailable = browserRecognitionAvailable();
  const [speechMode, setSpeechMode] = useState<"browser" | "local">(() =>
    browserRecognitionAvailable() ? "browser" : "local",
  );
  const [recognitionNotice, setRecognitionNotice] = useState("");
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
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voiceSettingsOpen, setVoiceSettingsOpen] = useState(false);
  const [prefs, setPrefs] = useState<VoicePreferences>({
    provider: "edge",
    persona: "warm",
  });
  const [sarvamAvailable, setSarvamAvailable] = useState(false);
  const [elevenLabsAvailable, setElevenLabsAvailable] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState("");
  const [previewing, setPreviewing] = useState(false);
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
  const audioUrl = useRef<string | null>(null);
  const browserSession = useRef<BrowserRecognitionSession | null>(null);
  const discardRecording = useRef(false);
  const captureVersion = useRef(0);
  cRef.current = c;
  const calc = calculation(c);
  const hi = lang === "hi";
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    if (screen === "home" || screen === "caseworker") cancelRecording();
  }, [screen]);
  useEffect(() => {
    let alive = true;
    fetch("/api/voices")
      .then((r) => r.json())
      .then((v) => {
        if (alive) {
          setSarvamAvailable(
            v.providers.some(
              (p: { id: string; available: boolean }) =>
                p.id === "sarvam" && p.available,
            ),
          );
          setElevenLabsAvailable(
            v.providers.some(
              (p: { id: string; available: boolean }) =>
                p.id === "elevenlabs" && p.available,
            ),
          );
          if (v.default_provider === "elevenlabs")
            setPrefs({ provider: "elevenlabs", persona: "warm" });
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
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
      if (audioUrl.current) URL.revokeObjectURL(audioUrl.current);
      clearTimeout(timer.current);
      browserSession.current?.abort();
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
    audio.current = null;
    if (audioUrl.current) URL.revokeObjectURL(audioUrl.current);
    audioUrl.current = null;
    setSpeaking(false);
    setVoiceLoading(false);
    setPreviewing(false);
  }
  function cancelRecording() {
    captureVersion.current++;
    discardRecording.current = true;
    browserSession.current?.abort();
    browserSession.current = null;
    if (recorder.current?.state === "recording") recorder.current.stop();
    stream.current?.getTracks().forEach((t) => t.stop());
    clearTimeout(timer.current);
    setRecording(false);
    setBusy(false);
  }
  async function speak(text: string, publicSample = false) {
    stopSpeaking();
    const request = speechRequest.current;
    if (publicSample) setPreviewing(true);
    setVoiceLoading(true);
    setVoiceNotice("");
    const provider = consent || publicSample ? prefs.provider : "local";
    const requestAudio = async (
      selected: VoicePreferences["provider"],
      spokenText = text,
    ) => {
      const r = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: spokenText,
          language: lang,
          provider: selected,
          persona: prefs.persona,
          cloud_consent: consent || publicSample,
        }),
      });
      if (!r.ok) throw Error("Speech unavailable");
      return r.blob();
    };
    try {
      let blob: Blob;
      try {
        blob = await requestAudio(provider);
      } catch (e) {
        if (request !== speechRequest.current) return;
        if (provider === "local") throw e;
        setVoiceNotice(
          lang === "hi"
            ? "ऑनलाइन आवाज़ नहीं चली। अभी साधारण लोकल आवाज़ में सुनिए।"
            : "Online speech is unavailable. Using the basic local voice for this reply.",
        );
        blob = await requestAudio(
          "local",
          (hi
            ? "ऑनलाइन आवाज़ अभी नहीं चल रही। साधारण आवाज़ में सुनिए। "
            : "Online speech is unavailable. Here is the basic voice. ") + text,
        );
      }
      const url = URL.createObjectURL(blob);
      if (request !== speechRequest.current) {
        URL.revokeObjectURL(url);
        return;
      }
      const a = new Audio(url);
      audio.current = a;
      audioUrl.current = url;
      const finish = () => {
        URL.revokeObjectURL(url);
        if (request === speechRequest.current) {
          audioUrl.current = null;
          setSpeaking(false);
          setVoiceLoading(false);
          setPreviewing(false);
        }
      };
      a.onended = finish;
      a.onerror = () => {
        finish();
        if (request === speechRequest.current)
          setError(
            lang === "hi"
              ? "आवाज़ नहीं चल पाई। फिर सुनने की कोशिश करें या किसी भरोसेमंद व्यक्ति की मदद लें।"
              : "Audio playback failed. Try again or ask a trusted helper.",
          );
      };
      setVoiceLoading(false);
      setSpeaking(true);
      await a.play();
    } catch {
      if (request !== speechRequest.current) return;
      setSpeaking(false);
      setVoiceLoading(false);
      setPreviewing(false);
      setError(
        "Audio playback is unavailable. Ask a trusted helper to read this reply; no data was changed.",
      );
    }
  }
  function previewVoice() {
    void speak(
      hi
        ? "नमस्ते। मैं साथी हूँ, आपका ए आई सहायक। आप आराम से बताइए। कोई बात याद न हो, तो हम उसे खाली छोड़ सकते हैं।"
        : "Hello. I am Saathi, your AI assistant. Take your time. If you cannot remember a detail, we can leave it unknown.",
      true,
    );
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
      say(confirmReply(f, fact.value, lang));
    } else say(lang === "hi" ? questions[f] : englishQuestions[f]);
  }
  function readSummary(next = cRef.current) {
    setReadRevision(next.revision);
    say(spokenSummary(next, lang));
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
      if (isNo(text)) {
        say(
          hi
            ? "आपकी बात अभी मंज़ूर नहीं की गई है। कौन सी बात बदलनी है, बताइए।"
            : "The account is not approved. Tell me which detail to change.",
        );
        return;
      }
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
    if (pending && isNo(text)) {
      const field = pending.field;
      setPending(null);
      say(hi ? questions[field] : englishQuestions[field]);
      return;
    }
    if (!pending && isYes(text)) {
      say(
        hi
          ? "पहले इस सवाल का जवाब बताइए। अभी केवल “हाँ” से कोई बात सही नहीं मानी जाएगी।"
          : "Please answer this question first. There is no detail waiting for a yes confirmation.",
      );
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
        (result.error.split(" / ")[hi ? 0 : 1] || result.error) +
        (n >= 2
          ? hi
            ? " याद नहीं है तो “पता नहीं” कह सकते हैं। किसी भरोसेमंद व्यक्ति की मदद भी ले सकते हैं।"
            : " You can leave it unknown or ask a trusted helper."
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
    say(confirmReply(f, result.value, lang));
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
  async function transcribe(
    blob: Blob,
    name = "recording.webm",
    version = captureVersion.current,
  ) {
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
      if (discardRecording.current || version !== captureVersion.current)
        return;
      const key = uid();
      await putFile(key, blob);
      if (!discardRecording.current && version === captureVersion.current)
        receive(result.text, key);
    } catch (e) {
      if (discardRecording.current || version !== captureVersion.current)
        return;
      const n = failures + 1;
      setFailures(n);
      const m =
        lang === "hi"
          ? `आवाज़ साफ़ नहीं समझ आई। ${n >= 2 ? "इसे “पता नहीं” छोड़ सकते हैं या किसी भरोसेमंद व्यक्ति की मदद ले सकते हैं।" : "पास आकर छोटी बात फिर बोलिए।"} कोई बात अपने आप नहीं भरी गई।`
          : `Speech was not clear. ${n >= 2 ? "You can leave this unknown or ask a trusted helper." : "Move closer and try a short answer."} Nothing was filled in.`;
      setError(`${m} ${e instanceof Error ? e.message : ""}`);
      say(m);
    } finally {
      if (version === captureVersion.current) setBusy(false);
    }
  }
  async function processRecording(
    blob: Blob,
    name: string,
    session: BrowserRecognitionSession | null,
    version: number,
  ) {
    const active = () =>
      !discardRecording.current && version === captureVersion.current;
    const announceRetry = () => {
      const notice = hi
        ? "आवाज़ पहचानने में दिक्कत हुई। आपकी रिकॉर्डिंग इसी सर्वर पर फिर समझ रहे हैं। थोड़ा इंतज़ार कीजिए।"
        : "Recognition had a problem. Retrying your recording on this server. Please wait.";
      setRecognitionNotice(notice);
      void speak(notice);
    };
    if (!active()) return;
    if (session) {
      setBusy(true);
      try {
        const result = await session.finish();
        if (!active()) return;
        if (!result.error && result.text.trim()) {
          const key = uid();
          await putFile(key, blob);
          if (active()) receive(result.text, key);
          return;
        }
        announceRetry();
      } catch {
        if (active()) announceRetry();
      } finally {
        if (version === captureVersion.current) {
          setBusy(false);
          browserSession.current = null;
        }
      }
    }
    if (active()) await transcribe(blob, name, version);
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
    if (speechMode === "local" && health.status !== "ready") {
      say(
        lang === "hi"
          ? "आवाज़ पहचानने वाला मॉडल अभी तैयार नहीं है। ऊपर की स्थिति देखिए और फिर कोशिश कीजिए।"
          : "The speech model is not ready. Check the status and retry.",
      );
      return;
    }
    const version = ++captureVersion.current;
    try {
      setBusy(true);
      discardRecording.current = false;
      setRecognitionNotice("");
      const media = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      if (version !== captureVersion.current) {
        media.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = media;
      const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find(
        (t) => MediaRecorder.isTypeSupported(t),
      );
      const r = new MediaRecorder(media, type ? { mimeType: type } : undefined);
      let session: BrowserRecognitionSession | null = null;
      if (speechMode === "browser" && browserAsrAvailable) {
        try {
          session = beginBrowserRecognition(media.getAudioTracks()[0], lang);
          browserSession.current = session;
        } catch {
          setRecognitionNotice(
            hi
              ? "ब्राउज़र की पहचान उपलब्ध नहीं है। रिकॉर्डिंग इसी सर्वर पर समझी जाएगी।"
              : "Browser recognition is unavailable. This recording will use the server.",
          );
        }
      }
      recorder.current = r;
      const chunks: BlobPart[] = [];
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      r.onstop = () => {
        setRecording(false);
        // Stop recognition before releasing its track, retaining the full final result.
        if (session) void session.finish();
        media.getTracks().forEach((t) => t.stop());
        void processRecording(
          new Blob(chunks, { type: r.mimeType }),
          r.mimeType.includes("mp4") ? "recording.m4a" : "recording.webm",
          session,
          version,
        );
      };
      r.start();
      setRecording(true);
      timer.current = window.setTimeout(
        () => r.state === "recording" && r.stop(),
        60000,
      );
    } catch {
      cancelRecording();
      setError(
        lang === "hi"
          ? "माइक नहीं खुला। ब्राउज़र में माइक की अनुमति दीजिए। आवाज़ की फ़ाइल भी चुन सकते हैं, या भरोसेमंद सहायक ले सकते हैं।"
          : "Microphone permission is unavailable. Allow it in the browser, upload audio, or ask a trusted helper.",
      );
    } finally {
      if (version === captureVersion.current) setBusy(false);
    }
  }
  function start() {
    if (!consent) return;
    setScreen("talk");
    setStep(-1);
    say(
      lang === "hi"
        ? welcome
        : "Hello. I am Saathi, your AI assistant. Tell me about the work and unpaid wages, in your own words. We will check each detail together.",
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
      audioUrl.current = u;
      a.onended = () => {
        URL.revokeObjectURL(u);
        if (audioUrl.current === u) audioUrl.current = null;
      };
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
    speechMode === "browser"
      ? hi
        ? "ब्राउज़र से तेज़ आवाज़ पहचान · इंटरनेट ज़रूरी"
        : "Browser speech recognition · internet required"
      : hi
        ? health.status === "ready"
          ? "आवाज़ समझने के लिए तैयार"
          : health.status === "loading"
            ? "आवाज़ का मॉडल तैयार हो रहा है…"
            : "आवाज़ सेवा से जुड़ रहे हैं…"
        : health.status === "ready"
          ? "Ready to listen"
          : health.status === "loading"
            ? "Preparing the speech model…"
            : "Connecting to speech service…";
  const completed = fields.filter((f) => c.facts[f].status !== "draft").length;
  const voiceLabel =
    prefs.provider === "elevenlabs"
      ? hi
        ? "ElevenLabs · हिन्दी आवाज़"
        : "ElevenLabs · Indian voice"
      : prefs.provider === "sarvam"
        ? "Sarvam · Indian persona"
        : prefs.provider === "local"
          ? hi
            ? "साधारण आवाज़"
            : "Basic voice"
          : hi
            ? prefs.persona === "warm"
              ? "स्वरा · नरम स्वर"
              : "मधुर · शांत स्वर"
            : prefs.persona === "warm"
              ? "Neerja · warm voice"
              : "Prabhat · steady voice";
  function editField(f: Field) {
    stopSpeaking();
    window.scrollTo({ top: 0, behavior: "instant" });
    setScreen("talk");
    returnToReview.current = fields.every(
      (key) => c.facts[key].status !== "draft",
    );
    setStep(fields.indexOf(f));
    setPending(null);
    say(hi ? questions[f] : englishQuestions[f]);
  }
  const cloudProvider =
    prefs.provider === "elevenlabs"
      ? "ElevenLabs"
      : prefs.provider === "sarvam"
        ? "Sarvam"
        : "Microsoft";
  const explanation = hi
    ? `मैं साथी हूँ, आपका ए आई सहायक। पहले अपने काम की बात बताइए। फिर हम नाम, दिन और पैसे साथ में जाँचेंगे। ${speechMode === "browser" ? "तेज़ आवाज़ पहचान के लिए रिकॉर्डिंग Chrome की Google सेवा को जाएगी। वह न चले तो इसी सर्वर पर समझने की कोशिश होगी। चाहें तो केवल सर्वर वाली पहचान चुन सकते हैं।" : "आवाज़ इसी सर्वर पर समझी जाती है।"} रिकॉर्डिंग इस ब्राउज़र में रहती है। ${prefs.provider === "local" ? "जवाब इसी सर्वर की साधारण आवाज़ में पढ़ा जाता है।" : `चुनी हुई ऑनलाइन आवाज़ के लिए जवाब का टेक्स्ट ${cloudProvider} को जाता है। साधारण आवाज़ चुनकर इसे रोक सकते हैं।`} किसी ठेकेदार या विभाग को अपने आप कुछ नहीं भेजेंगे। आप कभी भी रुक सकते हैं।`
    : `I am Saathi, an AI assistant. Tell me about the work. We will check names, days and payments together. ${speechMode === "browser" ? "Fast recognition sends audio to Google through Chrome. If it fails, this server retries the recording. You can choose server-only recognition." : "Audio is processed on this server."} Recordings stay in this browser. ${prefs.provider === "local" ? "Replies use basic speech on this server." : `The selected online speech sends reply text to ${cloudProvider}. Choose basic speech to avoid that service.`} Nothing is automatically sent to an employer or department. You can stop at any time.`;
  return (
    <div className="app-shell">
      <header className="site-header">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            stopSpeaking();
            setScreen("home");
          }}
          aria-label="HaqBol home"
        >
          <span className="brand-mark">
            <MessageCircle size={24} />
            <i />
          </span>
          <span>
            Haq<span className="brand-light">Bol</span>
            <small>
              {hi ? "मेहनत आपकी। बात आपकी।" : "Your work. Your account."}
            </small>
          </span>
        </a>
        <nav aria-label="Main navigation">
          <span className="prototype">TEST PROTOTYPE</span>
          <button
            className="nav"
            disabled={busy || recording}
            aria-label={hi ? "भाषा और आवाज़" : "Language and voice"}
            onClick={() => {
              stopSpeaking();
              setVoiceSettingsOpen(true);
            }}
          >
            <Settings2 size={18} />
            <span>{hi ? "भाषा और आवाज़" : "Language & voice"}</span>
          </button>
          <button
            className={"nav " + (screen === "caseworker" ? "active" : "")}
            aria-label={hi ? "केसवर्कर" : "Caseworker"}
            disabled={busy || recording}
            onClick={() => {
              stopSpeaking();
              setScreen("caseworker");
            }}
          >
            <FileText size={18} />
            <span>{hi ? "केसवर्कर" : "Caseworker"}</span>
          </button>
        </nav>
      </header>
      <div className="service-bar">
        <span
          className={"status-dot " + (health.status === "ready" ? "ready" : "")}
        />
        <span>
          {speechMode === "local" && health.status === "error"
            ? hi
              ? "आवाज़ सेवा अभी तैयार नहीं है"
              : "Speech needs attention"
            : statusLabel}
        </span>
        <span className="service-detail">
          {hi
            ? "हिन्दी · English · अपनी तरह बोलिए"
            : "Hindi · English · Speak in your own words"}
        </span>
        {health.status === "error" && (
          <button
            onClick={() => void fetch("/api/model/retry", { method: "POST" })}
          >
            {hi ? "फिर कोशिश करें" : "Retry model"}
          </button>
        )}
      </div>
      {speechMode === "local" && health.error && (
        <div className="service-error" role="status">
          {health.error} First launch needs internet to download the speech
          model.
        </div>
      )}
      {error && (
        <div className="error" role="alert">
          <AlertCircle size={21} />
          <span>{error}</span>
          <button
            className="icon-button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            <X size={19} />
          </button>
        </div>
      )}
      {screen === "home" ? (
        <main className="home">
          <section className="intro">
            <span className="eyebrow">
              <span className="tiny-line" />
              {hi
                ? "रुकी हुई मज़दूरी के लिए पहला कदम"
                : "A first step for unpaid wages"}
            </span>
            <h1>
              {hi ? (
                <>
                  अपनी बात कहिए।
                  <br />
                  <em>
                    हिसाब साथ में
                    <br className="desktop-break" /> देखेंगे।
                  </em>
                </>
              ) : (
                <>
                  You did the work.
                  <br />
                  <em>
                    Let’s get your
                    <br className="desktop-break" /> account clear.
                  </em>
                </>
              )}
            </h1>
            <p className="lead">
              {hi
                ? "किसने काम दिया, कितने दिन काम किया, कितने पैसे मिले। जो याद है, बस उतना बताइए।"
                : "Who hired you. How many days you worked. What you were paid. Start with what you remember."}
            </p>
            <button
              className="listen-link"
              onClick={() => void speak(explanation, true)}
            >
              <Volume2 size={20} />
              {hi ? "कैसे काम करता है? सुनिए" : "Hear how it works"}
            </button>
            <div className="journey">
              <div>
                <span>01</span>
                <strong>{hi ? "बोलिए" : "Tell your story"}</strong>
                <p>
                  {hi
                    ? "जैसे किसी अपने को बताते हैं।"
                    : "In your own words, at your pace."}
                </p>
              </div>
              <div>
                <span>02</span>
                <strong>{hi ? "सुनकर जाँचिए" : "Hear it back"}</strong>
                <p>
                  {hi
                    ? "गलत हो तो बोलकर बदल दीजिए।"
                    : "Correct anything we misheard."}
                </p>
              </div>
              <div>
                <span>03</span>
                <strong>{hi ? "अपने पास रखिए" : "Keep your account"}</strong>
                <p>
                  {hi
                    ? "किसको देना है, आप तय करें।"
                    : "You choose who to share it with."}
                </p>
              </div>
            </div>
            <p className="home-promise">
              <ShieldCheck size={21} />
              <span>
                {hi
                  ? "आपकी बात तैयार होगी। अगला कदम इंसान की मदद से तय होगा।"
                  : "Prepare the account here. A person helps with the next step."}
              </span>
            </p>
          </section>
          <section className="start-panel" aria-labelledby="start-heading">
            <div className="assistant-intro">
              <span className={"saathi-avatar " + prefs.persona}>
                <span />
                <span />
                <i />
              </span>
              <div>
                <span className="assistant-name">
                  {hi ? "साथी" : "Saathi"} <span className="ai-tag">AI</span>
                </span>
                <p>
                  {hi ? "आपकी बात सुनने में मदद" : "Here to help you be heard"}
                </p>
              </div>
              <span className="availability">
                <i />
                {hi ? "तैयार" : "Here for you"}
              </span>
            </div>
            <h2 id="start-heading">
              {hi
                ? "आराम से शुरू करते हैं।"
                : "Let’s take it one step at a time."}
            </h2>
            <p>
              {hi
                ? "लिखने या हिसाब करने की ज़रूरत नहीं। कोई बात याद न हो, तो उसे छोड़ सकते हैं।"
                : "You don’t need to type or do the maths. If you don’t remember something, we can leave it unknown."}
            </p>
            <button
              className="voice-picker"
              disabled={busy || recording}
              onClick={() => setVoiceSettingsOpen(true)}
            >
              <Headphones size={21} />
              <span>
                <strong>{voiceLabel}</strong>
                <small>
                  {prefs.provider === "local"
                    ? hi
                      ? "लोकल · बाहर की वॉइस सेवा नहीं"
                      : "Local · no external voice service"
                    : prefs.provider === "elevenlabs" ||
                        prefs.provider === "sarvam"
                      ? hi
                        ? "ऑनलाइन · अकाउंट के क्रेडिट"
                        : "Online · uses account credits"
                      : hi
                        ? "ऑनलाइन टेस्ट आवाज़ · मुफ़्त"
                        : "Online test voice · free"}
                </small>
              </span>
              <Settings2 size={18} />
            </button>
            <label className="consent">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => {
                  setConsent(e.target.checked);
                  if (!e.target.checked) stopSpeaking();
                }}
              />
              <span>
                {hi
                  ? "नीचे बताए तरीके से मेरी आवाज़ समझी जाए और रिकॉर्डिंग इस ब्राउज़र में रहे, इसकी सहमति है।"
                  : "I agree to the speech processing below and to keeping my draft and recordings in this browser."}
                <small>
                  {speechMode === "browser"
                    ? hi
                      ? "आवाज़ पहचानने के लिए रिकॉर्डिंग Google को जाएगी। न चले तो इसी सर्वर पर कोशिश होगी।"
                      : "Recognition sends audio to Google. If it fails, this server retries the recording."
                    : hi
                      ? "रिकॉर्डिंग इसी सर्वर पर समझी जाएगी। बाहर की ASR सेवा को नहीं भेजेंगे।"
                      : "Audio is recognised on this server, without an external ASR service."}
                </small>
                <small>
                  {prefs.provider === "local"
                    ? hi
                      ? "इस मोड में जवाब बाहर की वॉइस सेवा को नहीं जाएगा।"
                      : "Replies stay on the local speech service."
                    : hi
                      ? `ऑनलाइन आवाज़ के लिए जवाब का टेक्स्ट ${cloudProvider} को जाएगा।`
                      : `Online speech sends reply text to ${cloudProvider}.`}
                </small>
              </span>
            </label>
            <button
              className="primary start"
              disabled={!consent}
              onClick={start}
            >
              <Mic size={23} />
              {hi ? "बोलकर शुरू करें" : "Start speaking"}
            </button>
            {c.turns.length > 0 && (
              <button
                className="secondary full"
                disabled={!consent}
                onClick={() => {
                  setScreen("review");
                  readSummary();
                }}
              >
                <Clock3 size={19} />
                {hi ? "पिछली बात फिर खोलें" : "Continue saved account"}
              </button>
            )}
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
              />
              <span>
                {hi
                  ? "मैं टेस्ट के लिए काल्पनिक जानकारी दे रहा/रही हूँ।"
                  : "I am using fictional information for this test."}
              </span>
            </label>
            <div className="panel-foot">
              <ShieldCheck size={16} />
              {hi
                ? "ठेकेदार से अपने आप संपर्क नहीं होगा।"
                : "No employer is contacted automatically."}
            </div>
          </section>
        </main>
      ) : (
        <main className="workspace">
          <div className="page-heading">
            <div>
              <button
                className="back"
                onClick={() => {
                  stopSpeaking();
                  setScreen("home");
                }}
              >
                <ArrowLeft size={17} />
                {hi ? "शुरू का पेज" : "Home"}
              </button>
              <div className="eyebrow">
                {screen === "caseworker"
                  ? "CASEWORKER DESK"
                  : hi
                    ? "एक-एक बात, साथ में"
                    : "One detail at a time"}
                <span className="case-id">
                  {c.id.slice(0, 8)}
                  {c.fictional ? " · FICTIONAL TEST" : ""}
                </span>
              </div>
              <h1>
                {screen === "caseworker"
                  ? "A clearer account to start from."
                  : screen === "review"
                    ? hi
                      ? "सुनिए। जाँचिए। फिर मंज़ूर कीजिए।"
                      : "Hear it. Check it. Make it yours."
                    : hi
                      ? "जो याद है, उतना बताइए।"
                      : "Start with what you remember."}
              </h1>
            </div>
            <span className={"draft-label " + (approved(c) ? "approved" : "")}>
              {approved(c) ? <Check size={17} /> : <FileText size={17} />}{" "}
              {approved(c)
                ? hi
                  ? "आपने मंज़ूर किया"
                  : "Worker approved"
                : hi
                  ? "अभी ड्राफ़्ट है"
                  : "Draft"}{" "}
              · v{c.revision}
            </span>
          </div>
          <div className="work-grid">
            <section
              className={
                "conversation " +
                (screen === "caseworker" ? "caseworker-card" : "")
              }
            >
              {screen === "caseworker" ? (
                <>
                  <div className="section-heading">
                    <span className="eyebrow">WORKER-REPORTED ACCOUNT</span>
                    <ShieldCheck size={21} />
                  </div>
                  <h2>Prepared for human review</h2>
                  <p className="callout">
                    The worker has checked their account, not established a
                    legal claim. Statements and supporting files remain
                    separate. No complaint has been filed.
                  </p>
                  <div className="review-metrics">
                    <div>
                      <strong>
                        {completed}
                        <small> / 7</small>
                      </strong>
                      <span>details checked or unknown</span>
                    </div>
                    <div>
                      <strong>{c.turns.filter((t) => t.audio).length}</strong>
                      <span>source recordings</span>
                    </div>
                    <div>
                      <strong>{missingFields(c).length}</strong>
                      <span>details left unknown</span>
                    </div>
                  </div>
                  <h3>Follow-up gaps</h3>
                  <p>
                    {missingFields(c).length
                      ? missingFields(c)
                          .map((f) => labels[f])
                          .join(" · ")
                      : completed < 7
                        ? "Some details still need a read-back and confirmation."
                        : "No field is marked unknown. Independent checks may still be needed."}
                  </p>
                  <details className="case-details">
                    <summary>Full account and capture chronology</summary>
                    <pre className="summary-pre">{summaryText(c)}</pre>
                  </details>
                  <h3>Original recordings</h3>
                  <p className="muted">
                    Listen to what the worker said. A transcript may contain
                    errors.
                  </p>
                  <div className="source-list">
                    {c.turns
                      .filter((t) => t.audio)
                      .map((t) => (
                        <button key={t.id} onClick={() => void playTurn(t)}>
                          <Headphones size={19} />
                          <span>
                            <strong>
                              {t.field === "story"
                                ? "Opening account"
                                : t.field === "review"
                                  ? "Account review"
                                  : labels[t.field]}
                            </strong>
                            <small>{t.text}</small>
                          </span>
                        </button>
                      ))}
                    {!c.turns.some((t) => t.audio) && (
                      <p className="empty-note">
                        No source recordings in this account yet.
                      </p>
                    )}
                  </div>
                  <h3>Supporting records</h3>
                  <p className="muted">
                    Optional. No identity documents for this test. No OCR or
                    independent verification.
                  </p>
                  <label className="setting-label" htmlFor="record-note">
                    What is this record?
                  </label>
                  <input
                    id="record-note"
                    className="note-input"
                    placeholder="Optional helper note"
                    value={uploadNote}
                    onChange={(e) => setUploadNote(e.target.value)}
                  />
                  <label className="secondary file-control">
                    <Upload size={18} />
                    Add a receipt or message image
                    <input
                      type="file"
                      accept="image/*,.pdf,.txt"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f && f.size < 10 * 1024 * 1024) void attach(f);
                        else if (f)
                          setError("Please choose a file below 10 MB.");
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {c.attachments.map((a) => (
                    <div className="attachment" key={a.id}>
                      <FileText size={18} />
                      <span>
                        <strong>{a.name}</strong>
                        <small>{a.note} · supplied, not verified</small>
                      </span>
                    </div>
                  ))}
                  <details className="case-details">
                    <summary>
                      Change history · {c.history.length} changes
                    </summary>
                    <div className="history">
                      {c.history.map((h, i) => (
                        <p key={i}>
                          <strong>{labels[h.field]}</strong>
                          <br />
                          {format(h.before.value, h.field)} →{" "}
                          {format(h.after.value, h.field)} · {h.after.status}
                        </p>
                      ))}
                    </div>
                  </details>
                </>
              ) : (
                <>
                  <div className="conversation-top">
                    <div className="assistant-intro">
                      <span className={"saathi-avatar small " + prefs.persona}>
                        <span />
                        <span />
                        <i />
                      </span>
                      <div>
                        <span className="assistant-name">
                          {hi ? "साथी" : "Saathi"}{" "}
                          <span className="ai-tag">AI</span>
                        </span>
                        <p>
                          {voiceLoading
                            ? hi
                              ? "जवाब की आवाज़ तैयार हो रही है…"
                              : "Preparing the reply…"
                            : speaking
                              ? hi
                                ? "सुनिए, फिर अपनी बात कहिए"
                                : "Listen, then tell me"
                              : recording
                                ? hi
                                  ? "आपको सुन रहे हैं"
                                  : "Listening to you"
                                : hi
                                  ? "आपकी रफ़्तार से, आपकी भाषा में"
                                  : "Your pace. Your words."}
                        </p>
                      </div>
                    </div>
                    <button
                      className="icon-button"
                      onClick={() => {
                        stopSpeaking();
                        setVoiceSettingsOpen(true);
                      }}
                      aria-label="Change voice"
                      disabled={busy || recording}
                    >
                      <Settings2 size={20} />
                    </button>
                  </div>
                  <div className="progress-heading">
                    <span>
                      {screen === "review"
                        ? hi
                          ? "आख़िरी जाँच"
                          : "Final check"
                        : step < 0
                          ? hi
                            ? "पहले, आपकी बात"
                            : "First, your story"
                          : hi
                            ? `बात ${step + 1} / 7`
                            : `Detail ${step + 1} of 7`}
                    </span>
                    <span>
                      {hi
                        ? `${completed} बातें जाँचीं`
                        : `${completed} details checked`}
                    </span>
                  </div>
                  <div
                    className="progress-track"
                    role="progressbar"
                    aria-label="Details checked"
                    aria-valuenow={completed}
                    aria-valuemin={0}
                    aria-valuemax={7}
                  >
                    {fields.map((f) => (
                      <i
                        key={f}
                        className={c.facts[f].status !== "draft" ? "done" : ""}
                      />
                    ))}
                  </div>
                  {screen === "review" ? (
                    <div className="review-prompt">
                      <span className="review-symbol">
                        <Check size={27} />
                      </span>
                      <h2>
                        {approved(c)
                          ? hi
                            ? "आपकी बात मंज़ूर हो गई।"
                            : "You approved this account."
                          : hi
                            ? "आपकी बात ठीक लिखी है?"
                            : "Does this reflect your account?"}
                      </h2>
                      <p>
                        {hi
                          ? "पूरा हिसाब सुनिए। कुछ गलत हो तो बोलिए, जैसे “मैंने बाईस दिन काम किया।”"
                          : "Hear the full account. Correct anything by speaking, for example “I worked twenty-two days.”"}
                      </p>
                      <details className="readback-text">
                        <summary>
                          {hi ? "पूरा जवाब पढ़ें" : "Read the full reply"}
                        </summary>
                        <p>{reply}</p>
                      </details>
                    </div>
                  ) : (
                    <p className="assistant-reply" lang={lang}>
                      {reply}
                    </p>
                  )}
                  <div className="reply-controls">
                    <button
                      className="listen-link"
                      disabled={busy || recording}
                      onClick={() =>
                        speaking || voiceLoading
                          ? stopSpeaking()
                          : void speak(reply)
                      }
                    >
                      {speaking || voiceLoading ? (
                        <Square size={16} />
                      ) : (
                        <Volume2 size={19} />
                      )}{" "}
                      {speaking || voiceLoading
                        ? hi
                          ? "आवाज़ रोकें"
                          : "Stop playback"
                        : hi
                          ? "फिर सुनिए"
                          : "Hear again"}
                    </button>
                    <span>
                      {voiceNotice
                        ? hi
                          ? "साधारण आवाज़"
                          : "Basic fallback"
                        : prefs.provider === "local"
                          ? hi
                            ? "लोकल आवाज़"
                            : "Local speech"
                          : prefs.provider === "elevenlabs"
                            ? "ElevenLabs"
                            : prefs.provider === "sarvam"
                              ? "Sarvam"
                              : hi
                                ? "ऑनलाइन टेस्ट आवाज़"
                                : "Online test voice"}
                    </span>
                  </div>
                  {voiceNotice && (
                    <p className="voice-notice" role="status">
                      {voiceNotice}
                    </p>
                  )}
                  {recognitionNotice && (
                    <p className="voice-notice" role="status">
                      {recognitionNotice}
                    </p>
                  )}
                  <div className={"mic-area " + (recording ? "recording" : "")}>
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
                        <Mic size={33} />
                      )}
                    </button>
                    <div className="mic-instructions">
                      <strong>
                        {busy
                          ? hi
                            ? "आपकी बात समझ रहे हैं…"
                            : "Understanding your words…"
                          : recording
                            ? hi
                              ? "बोलिए। खत्म हो तो दबाइए।"
                              : "Speak. Tap again when done."
                            : hi
                              ? "दबाइए और बोलिए"
                              : "Tap and speak"}
                      </strong>
                      <span>
                        {recording
                          ? hi
                            ? "एक बार में 60 सेकंड तक"
                            : "Up to 60 seconds at a time"
                          : hi
                            ? "हिन्दी, English या दोनों मिलाकर"
                            : "Hindi, English, or a mix of both"}
                      </span>
                      {recording && (
                        <div className="wave" aria-hidden="true">
                          {[10, 18, 26, 14, 24, 32, 19, 13, 27, 18, 10].map(
                            (h, i) => (
                              <i
                                key={i}
                                style={{
                                  height: h,
                                  animationDelay: `${i * 0.08}s`,
                                }}
                              />
                            ),
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="voice-shortcuts">
                    {pending ? (
                      <>
                        <button
                          disabled={busy || recording}
                          className="confirm-answer"
                          onClick={() =>
                            receive(hi ? "हाँ सही है" : "yes correct")
                          }
                        >
                          <Check size={18} />
                          {hi ? "हाँ, सही है" : "Yes, correct"}
                        </button>
                        <button
                          disabled={busy || recording}
                          onClick={() => {
                            setPending(null);
                            say(
                              hi
                                ? questions[pending.field]
                                : englishQuestions[pending.field],
                            );
                          }}
                        >
                          {hi ? "नहीं, बदलना है" : "No, let me change it"}
                        </button>
                      </>
                    ) : null}
                    {screen !== "review" && (
                      <button
                        disabled={busy || recording}
                        onClick={() =>
                          step < 0
                            ? ask(0)
                            : receive(hi ? "पता नहीं" : "I do not know")
                        }
                      >
                        {step < 0
                          ? hi
                            ? "सीधे सवाल पूछिए"
                            : "Ask me the questions"
                          : hi
                            ? "अभी याद नहीं"
                            : "I don’t remember"}
                      </button>
                    )}
                  </div>
                  {screen === "review" && (
                    <div className="approval-actions">
                      <button
                        className="secondary"
                        disabled={busy || recording}
                        onClick={() => readSummary()}
                      >
                        <Volume2 size={19} />
                        {hi ? "पूरा हिसाब सुनें" : "Hear full account"}
                      </button>
                      <button
                        className="primary"
                        disabled={
                          !canApprove(c) || approved(c) || busy || recording
                        }
                        onClick={() => receive("approve")}
                      >
                        <Check size={19} />
                        {approved(c)
                          ? hi
                            ? "मंज़ूर है"
                            : "Approved"
                          : hi
                            ? "हाँ, मेरी बात सही है"
                            : "This reflects my account"}
                      </button>
                    </div>
                  )}
                  {heard && (
                    <div className="heard">
                      <span>{hi ? "आपकी बात से हमने सुना" : "WE HEARD"}</span>
                      <p>“{heard}”</p>
                      <small>
                        {hi
                          ? "सुनने में गलती हो सकती है। सही बात बोलकर बदल दीजिए।"
                          : "We may have misheard. Speak again to correct it."}
                      </small>
                    </div>
                  )}
                  <details
                    className="helper"
                    onToggle={(e) => setShowText(e.currentTarget.open)}
                  >
                    <summary>
                      {hi
                        ? "माइक न चले या किसी की मदद चाहिए?"
                        : "Microphone trouble or using a helper?"}
                    </summary>
                    {showText && (
                      <>
                        <label className="file-control secondary">
                          <Upload size={18} />
                          {hi
                            ? "आवाज़ की फ़ाइल चुनें"
                            : "Upload a voice recording"}
                          <input
                            type="file"
                            accept="audio/*"
                            disabled={recording || busy}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) {
                                discardRecording.current = false;
                                captureVersion.current++;
                                void transcribe(f, f.name);
                              }
                              e.target.value = "";
                            }}
                          />
                        </label>
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (busy || recording) return;
                            if (!consent) {
                              setScreen("home");
                              return;
                            }
                            receive(draft);
                            setDraft("");
                          }}
                        >
                          <input
                            aria-label="Helper text answer"
                            placeholder={
                              hi
                                ? "सहायक यहाँ जवाब लिख सकता है"
                                : "Optional helper text answer"
                            }
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                          />
                          <button
                            type="submit"
                            disabled={busy || recording || !draft.trim()}
                          >
                            {hi ? "जवाब दें" : "Use answer"}
                          </button>
                        </form>
                        <p>
                          {hi
                            ? "लिखना ज़रूरी नहीं है। यह केवल सहायक विकल्प है।"
                            : "Typing is optional. The full flow works by voice."}
                        </p>
                      </>
                    )}
                  </details>
                </>
              )}
            </section>
            <aside className="account">
              <div className="section-heading">
                <span className="eyebrow">
                  {hi ? "आपकी बात का हिसाब" : "YOUR ACCOUNT"}
                </span>
                <span className="saved">
                  <i />
                  {hi ? "यहीं सेव है" : "Saved here"}
                </span>
              </div>
              <h2>{hi ? "अब तक की बातें" : "The details so far"}</h2>
              <p className="account-hint">
                {hi
                  ? "कोई बात बदलनी है? उस पर दबाइए।"
                  : "Tap any detail to change it."}
              </p>
              <div className="facts">
                {fields.map((f, i) => (
                  <button
                    key={f}
                    disabled={busy || recording}
                    className={
                      "fact " +
                      (screen === "talk" && step === i ? "current" : "")
                    }
                    onClick={() => {
                      if (!consent) {
                        setScreen("home");
                        return;
                      }
                      editField(f);
                    }}
                  >
                    <span className="fact-index">
                      {c.facts[f].status === "confirmed" ? (
                        <Check size={15} />
                      ) : (
                        String(i + 1).padStart(2, "0")
                      )}
                    </span>
                    <span className="fact-content">
                      <span className="fact-name">
                        {hi ? hiLabels[f] : labels[f]}
                      </span>
                      <strong
                        className={c.facts[f].value === null ? "unfilled" : ""}
                      >
                        {c.facts[f].value === null
                          ? c.facts[f].status === "unknown"
                            ? hi
                              ? "अभी पता नहीं"
                              : "Left unknown"
                            : hi
                              ? "अभी पूछना है"
                              : "Still to ask"
                          : f === "days"
                            ? `${c.facts[f].value} ${hi ? "दिन" : "days"}`
                            : format(c.facts[f].value, f)}
                      </strong>
                      <small className={c.facts[f].status}>
                        {c.facts[f].status === "confirmed"
                          ? hi
                            ? "सुनकर सही बताया"
                            : "Read back & confirmed"
                          : c.facts[f].status === "unknown"
                            ? hi
                              ? "खाली रखा है"
                              : "Left unresolved"
                            : c.facts[f].value !== null
                              ? hi
                                ? "सुनकर जाँचना है"
                                : "Needs confirmation"
                              : ""}
                      </small>
                    </span>
                    {c.facts[f].value !== null && (
                      <span className="edit-label">
                        {hi ? "बदलें" : "Edit"}
                      </span>
                    )}
                  </button>
                ))}
              </div>
              <div className="balance">
                <span>
                  {hi ? "कटौती से पहले का हिसाब" : "BALANCE BEFORE DEDUCTIONS"}
                </span>
                <strong>
                  {calc ? `₹${calc.balance.toLocaleString("en-IN")}` : "—"}
                </strong>
                <p>
                  {calc
                    ? `${c.facts.days.value} ${hi ? "दिन" : "days"} × ₹${c.facts.rate.value} − ₹${calc.payments.toLocaleString("en-IN")}`
                    : hi
                      ? "दिन, रोज़ की मज़दूरी और मिले पैसे जाँचने के बाद हिसाब बनेगा।"
                      : "Calculated after days, daily rate and received payments are confirmed."}
                </p>
                {calc?.warning && <p className="warning">{calc.warning}</p>}
                <small>
                  {hi
                    ? "कटौती अलग रखी है। यह आपकी बताई बात का हिसाब है, कोई फैसला नहीं।"
                    : "Deductions stay separate. This is an indicative calculation of the worker’s account."}
                </small>
              </div>
              <button
                className="secondary full"
                disabled={!consent || busy || recording}
                onClick={() => {
                  setScreen("review");
                  readSummary();
                }}
              >
                <Volume2 size={18} />
                {hi ? "अपनी पूरी बात सुनें" : "Hear & review account"}
              </button>
              <button
                className="primary full"
                disabled={!approved(c) || busy || recording}
                onClick={() => void handleExport()}
              >
                <Download size={19} />
                {hi ? "मंज़ूर किया हुआ पैक रखें" : "Download approved pack"}
              </button>
              {approved(c) && (
                <button
                  className="plain"
                  onClick={() =>
                    download(
                      new Blob([summaryText(c)], {
                        type: "text/plain;charset=utf-8",
                      }),
                      "haqbol-summary.txt",
                    )
                  }
                >
                  {hi
                    ? "केवल लिखी हुई बात डाउनलोड करें"
                    : "Download text summary only"}
                </button>
              )}
              <p className="sharing-note">
                <ShieldCheck size={16} />
                {hi ? "साझा करना आपका फैसला है।" : "Sharing is your choice."}
              </p>
            </aside>
          </div>
          <div className="bottom-note">
            <ShieldCheck size={19} />
            <span>
              {hi
                ? "यह मदद माँगने की तैयारी है। आगे का कदम केसवर्कर के साथ तय करें।"
                : "Preparation for human support. No complaint filed. No promise of recovery."}
            </span>
            <button
              onClick={() => {
                if (
                  confirm(
                    hi
                      ? "यह ड्राफ़्ट और इस ब्राउज़र की रिकॉर्डिंग मिटा दें? ज़रूरत हो तो पहले पैक डाउनलोड करें।"
                      : "Delete this draft and its local recordings? Export first if you need a copy.",
                  )
                ) {
                  stopSpeaking();
                  clearCase();
                  commit(newCase());
                  setScreen("home");
                  setConsent(false);
                  setHeard("");
                  setPending(null);
                }
              }}
            >
              <Trash2 size={16} />
              {hi ? "यहाँ से मिटाएँ" : "Delete local account"}
            </button>
          </div>
        </main>
      )}
      <footer>
        <span>
          <span className="footer-mark">HaqBol</span> ·{" "}
          {hi
            ? "आपकी आवाज़ से, आपकी बात तक।"
            : "From your voice to an account you can check."}
        </span>
        <span>
          {hi
            ? "टेस्ट प्रोटोटाइप · इंसान की समीक्षा ज़रूरी"
            : "Test prototype · Human review required"}
        </span>
      </footer>
      <VoiceSettings
        open={voiceSettingsOpen}
        onClose={() => {
          stopSpeaking();
          setVoiceSettingsOpen(false);
        }}
        lang={lang}
        setLang={(l) => {
          stopSpeaking();
          setLang(l);
          if (screen === "review") setReply(spokenSummary(cRef.current, l));
          else if (screen === "talk")
            setReply(
              pending
                ? confirmReply(pending.field, pending.value, l)
                : step < 0
                  ? l === "hi"
                    ? welcome
                    : "Hello. I am Saathi, your AI assistant. Tell me about the work and unpaid wages in your own words."
                  : l === "hi"
                    ? questions[fields[Math.min(step, 6)]]
                    : englishQuestions[fields[Math.min(step, 6)]],
            );
        }}
        prefs={prefs}
        onChange={(v) => {
          stopSpeaking();
          setPrefs(v);
          setVoiceNotice("");
          if (v.provider !== prefs.provider) {
            setConsent(false);
            setScreen("home");
          }
        }}
        onPreview={previewVoice}
        previewing={previewing}
        speechMode={speechMode}
        browserSpeechAvailable={browserAsrAvailable}
        onSpeechModeChange={(mode) => {
          cancelRecording();
          stopSpeaking();
          setSpeechMode(mode);
          setRecognitionNotice("");
          setConsent(false);
          setScreen("home");
        }}
        sarvamAvailable={sarvamAvailable}
        elevenLabsAvailable={elevenLabsAvailable}
        notice={voiceNotice}
      />
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
