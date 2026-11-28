import { useEffect, useRef } from "react";
import { Check, Headphones, ShieldCheck, Volume2, Wifi, X } from "lucide-react";
export type VoiceProvider = "edge" | "local" | "sarvam" | "elevenlabs";
export type VoicePersona = "warm" | "steady";
export type VoicePreferences = {
  provider: VoiceProvider;
  persona: VoicePersona;
};
export function VoiceSettings({
  open,
  onClose,
  lang,
  setLang,
  prefs,
  onChange,
  onPreview,
  previewing,
  sarvamAvailable,
  elevenLabsAvailable,
  notice,
  speechMode,
  onSpeechModeChange,
  browserSpeechAvailable,
}: {
  open: boolean;
  onClose: () => void;
  lang: "hi" | "en";
  setLang: (l: "hi" | "en") => void;
  prefs: VoicePreferences;
  onChange: (v: VoicePreferences) => void;
  onPreview: () => void;
  previewing: boolean;
  sarvamAvailable: boolean;
  elevenLabsAvailable: boolean;
  notice: string;
  speechMode: "browser" | "local";
  onSpeechModeChange: (mode: "browser" | "local") => void;
  browserSpeechAvailable: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (open && !el?.open) el?.showModal();
    if (!open && el?.open) el.close();
  }, [open]);
  const hi = lang === "hi";
  return (
    <dialog
      ref={ref}
      className="voice-dialog"
      aria-labelledby="voice-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="dialog-heading">
        <span className="dialog-icon">
          <Headphones size={22} />
        </span>
        <button
          className="icon-button"
          onClick={onClose}
          aria-label="Close voice settings"
        >
          <X size={22} />
        </button>
      </div>
      <h2 id="voice-dialog-title">
        {hi ? "अपनी पसंद की आवाज़ चुनिए" : "A voice you feel comfortable with"}
      </h2>
      <p>
        {hi
          ? "पहले सुन लीजिए। बातचीत के बीच भी बदल सकते हैं।"
          : "Hear a short sample. You can change it during the conversation."}
      </p>
      <label className="setting-label">
        {hi ? "बातचीत की भाषा" : "Conversation language"}
      </label>
      <div className="segmented">
        <button aria-pressed={hi} onClick={() => setLang("hi")}>
          हिन्दी + English
        </button>
        <button aria-pressed={!hi} onClick={() => setLang("en")}>
          English · India
        </button>
      </div>
      {
        <>
          <label className="setting-label">
            {hi ? "आपकी बात समझने का तरीका" : "Speech recognition"}
          </label>
          <div className="mode-choices">
            <button
              className={speechMode === "browser" ? "chosen" : ""}
              disabled={!browserSpeechAvailable}
              aria-pressed={speechMode === "browser"}
              onClick={() => onSpeechModeChange("browser")}
            >
              <Wifi size={20} />
              <span>
                <strong>
                  {hi ? "तेज़ पहचान · Chrome" : "Fast recognition · Chrome"}
                </strong>
                <small>
                  {hi
                    ? "आवाज़ Google को जाएगी · इंटरनेट ज़रूरी"
                    : "Sends audio to Google · needs internet"}
                </small>
              </span>
              {speechMode === "browser" && <Check size={18} />}
            </button>
            <button
              className={speechMode === "local" ? "chosen" : ""}
              aria-pressed={speechMode === "local"}
              onClick={() => onSpeechModeChange("local")}
            >
              <ShieldCheck size={20} />
              <span>
                <strong>
                  {hi ? "इसी सर्वर पर पहचान" : "Recognise on this server"}
                </strong>
                <small>
                  {hi
                    ? "धीमा हो सकता है · बाहर की ASR सेवा नहीं"
                    : "May be slower · no external ASR service"}
                </small>
              </span>
              {speechMode === "local" && <Check size={18} />}
            </button>
          </div>
          <p className="voice-disclosure">
            {hi
              ? "ब्राउज़र की पहचान न चले तो रिकॉर्डिंग इसी सर्वर पर समझने की कोशिश होगी। अपलोड की गई आवाज़ की फ़ाइल हमेशा सर्वर पर समझी जाती है।"
              : "If browser recognition fails, the recording is retried on this server. Uploaded audio files always use server recognition."}
          </p>
        </>
      }
      {prefs.provider !== "elevenlabs" && (
        <>
          <label className="setting-label">
            {hi ? "आवाज़ का अंदाज़" : "Voice style"}
          </label>
          <div className="persona-choices">
            {(["warm", "steady"] as const).map((p) => (
              <button
                key={p}
                className={
                  "persona-choice " + (prefs.persona === p ? "chosen" : "")
                }
                disabled={prefs.provider === "local"}
                aria-pressed={prefs.persona === p}
                onClick={() => onChange({ ...prefs, persona: p })}
              >
                <span className={"persona-avatar " + p}>
                  {p === "warm" ? "स" : "ह"}
                </span>
                <strong>
                  {p === "warm"
                    ? hi
                      ? "सहज और नरम"
                      : "Warm & gentle"
                    : hi
                      ? "शांत और सहज"
                      : "Calm & steady"}
                </strong>
                <small>
                  {p === "warm"
                    ? hi
                      ? "महिला स्वर · स्वरा"
                      : "Female voice · Neerja"
                    : hi
                      ? "पुरुष स्वर · मधुर"
                      : "Male voice · Prabhat"}
                </small>
                {prefs.persona === p && <Check size={17} />}
              </button>
            ))}
          </div>
        </>
      )}
      {prefs.provider === "elevenlabs" && (
        <p className="voice-disclosure">
          {hi
            ? "आपके अकाउंट की हिन्दी / भारतीय आवाज़। बोलने की गति थोड़ी धीमी रखी है, ताकि दिन और पैसे साफ़ सुनाई दें।"
            : "Uses your account’s Hindi / Indian voice, with slightly slower delivery for days and amounts."}
        </p>
      )}
      <label className="setting-label">
        {hi ? "आवाज़ कैसे चले" : "Speech mode"}
      </label>
      <div className="mode-choices">
        <button
          className={prefs.provider === "elevenlabs" ? "chosen" : ""}
          disabled={!elevenLabsAvailable}
          onClick={() => onChange({ ...prefs, provider: "elevenlabs" })}
          aria-pressed={prefs.provider === "elevenlabs"}
        >
          <Volume2 size={20} />
          <span>
            <strong>
              ElevenLabs ·{" "}
              {hi ? "हिन्दी / भारतीय आवाज़" : "Hindi / Indian voice"}
            </strong>
            <small>
              {elevenLabsAvailable
                ? hi
                  ? "अकाउंट के क्रेडिट इस्तेमाल होंगे"
                  : "Uses the configured account’s credits"
                : hi
                  ? "इस डेमो में अभी उपलब्ध नहीं"
                  : "Not configured for this demo yet"}
            </small>
          </span>
          {prefs.provider === "elevenlabs" && <Check size={18} />}
        </button>
        <button
          className={prefs.provider === "edge" ? "chosen" : ""}
          onClick={() => onChange({ ...prefs, provider: "edge" })}
          aria-pressed={prefs.provider === "edge"}
        >
          <Wifi size={20} />
          <span>
            <strong>
              {hi ? "नैचुरल आवाज़ · ऑनलाइन" : "Natural voice · online"}
            </strong>
            <small>
              {hi
                ? "टेस्ट के लिए मुफ़्त, कोई API key नहीं"
                : "Free test mode. No API key needed."}
            </small>
          </span>
          {prefs.provider === "edge" && <Check size={18} />}
        </button>
        <button
          className={prefs.provider === "local" ? "chosen" : ""}
          onClick={() => onChange({ ...prefs, provider: "local" })}
          aria-pressed={prefs.provider === "local"}
        >
          <ShieldCheck size={20} />
          <span>
            <strong>
              {hi ? "साधारण आवाज़ · लोकल" : "Basic voice · local"}
            </strong>
            <small>
              {hi
                ? "थोड़ी मशीनी, बाहर की वॉइस सेवा नहीं"
                : "More robotic. No external speech service."}
            </small>
          </span>
          {prefs.provider === "local" && <Check size={18} />}
        </button>
        {sarvamAvailable && (
          <button
            className={prefs.provider === "sarvam" ? "chosen" : ""}
            onClick={() => onChange({ ...prefs, provider: "sarvam" })}
            aria-pressed={prefs.provider === "sarvam"}
          >
            <Volume2 size={20} />
            <span>
              <strong>Sarvam · Indian persona</strong>
              <small>Uses the configured server account and credits.</small>
            </span>
            {prefs.provider === "sarvam" && <Check size={18} />}
          </button>
        )}
      </div>
      <p className="voice-disclosure">
        {prefs.provider === "local"
          ? hi
            ? "इस मोड में जवाब डिवाइस या इसी सर्वर की आवाज़ में पढ़ा जाता है।"
            : "Replies use a local device voice or this server."
          : prefs.provider === "elevenlabs"
            ? hi
              ? "इस आवाज़ के लिए जवाब का टेक्स्ट ElevenLabs को भेजा जाएगा। अकाउंट की गोपनीयता और रखने की सेटिंग लागू होगी।"
              : "Reply text is sent to ElevenLabs. The account’s provider retention settings apply."
            : prefs.provider === "edge"
              ? hi
                ? "ऑनलाइन आवाज़ के लिए जवाब का टेक्स्ट Microsoft को भेजा जाता है। यह टेस्ट सेवा है; इंटरनेट ज़रूरी है।"
                : "Online speech sends reply text to Microsoft. This is a test service and needs internet."
              : hi
                ? "इस आवाज़ के लिए जवाब का टेक्स्ट Sarvam को भेजा जाएगा।"
                : "Reply text is sent to Sarvam using the configured account."}
      </p>
      {notice && (
        <p className="voice-notice" role="status">
          {notice}
        </p>
      )}
      <button
        className="secondary preview-voice"
        onClick={onPreview}
        disabled={previewing}
      >
        <Volume2 size={20} />
        {previewing
          ? hi
            ? "सुनिए…"
            : "Playing sample…"
          : hi
            ? "इस आवाज़ का नमूना सुनें"
            : "Hear a short sample"}
      </button>
      <button className="primary full" onClick={onClose}>
        {hi ? "यह आवाज़ ठीक है" : "Use this voice"}
      </button>
      <details className="operator-note">
        <summary>About this test voice</summary>
        <p>
          The free mode uses the third-party edge-tts client for Microsoft's
          Edge online service. It is not the supported Azure Speech API and has
          no promised availability. Basic speech remains available. ElevenLabs
          and Sarvam are optional and need server keys and account allowance.
          The selected provider is always shown; failure falls back to local
          speech, never another cloud provider.
        </p>
      </details>
    </dialog>
  );
}
