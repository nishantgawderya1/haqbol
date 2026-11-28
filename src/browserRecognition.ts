// Chrome's online Web Speech service. Audio goes to the browser provider;
// the caller must explain this and obtain consent before starting a session.
type RecognitionEvent = {
  resultIndex: number;
  results: {
    length: number;
    [n: number]: { isFinal: boolean; [n: number]: { transcript: string } };
  };
};
type NativeRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: (track?: MediaStreamTrack) => void;
  stop: () => void;
  abort: () => void;
};
type RecognitionWindow = Window & {
  SpeechRecognition?: new () => NativeRecognition;
  webkitSpeechRecognition?: new () => NativeRecognition;
};
export type BrowserRecognitionResult = { text: string; error?: string };
export type BrowserRecognitionSession = {
  finish: () => Promise<BrowserRecognitionResult>;
  abort: () => void;
};
function constructor() {
  const w = window as RecognitionWindow;
  return w.SpeechRecognition || w.webkitSpeechRecognition;
}
export function browserRecognitionAvailable() {
  // The tested service is Chrome's Google-backed recognizer. Other browser
  // implementations can use different services or require their own setup.
  const version = Number(navigator.userAgent.match(/Chrome\/(\d+)/)?.[1]);
  return (
    !!constructor() &&
    version >= 135 &&
    !/Edg\/|Android|iPhone|iPad/i.test(navigator.userAgent)
  );
}
export function beginBrowserRecognition(
  track: MediaStreamTrack,
  language: "hi" | "en",
): BrowserRecognitionSession {
  const C = constructor();
  if (!C) throw Error("Browser recognition is unavailable");
  const recognition = new C();
  recognition.lang = language === "hi" ? "hi-IN" : "en-IN";
  recognition.continuous = true;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  let settled = false;
  let finishing = false;
  let finalText = "";
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let resolve!: (r: BrowserRecognitionResult) => void;
  const result = new Promise<BrowserRecognitionResult>((r) => {
    resolve = r;
  });
  const done = (error?: string) => {
    if (settled) return;
    if (error) finalText = "";
    settled = true;
    clearTimeout(timeout);
    resolve({ text: finalText.trim(), error });
  };
  recognition.onresult = (e) => {
    for (let i = e.resultIndex; i < e.results.length; i++)
      if (e.results[i].isFinal) finalText += e.results[i][0].transcript + " ";
  };
  // Never use a partial response after an error: a missing last phrase could
  // contain a correction or a negation. The original recording can be retried locally.
  recognition.onerror = (e) => {
    finalText = "";
    done(e.error);
  };
  recognition.onend = () =>
    done(
      !finishing ? "ended-early" : finalText.trim() ? undefined : "no-speech",
    );
  try {
    recognition.start(track);
  } catch {
    done("unavailable");
  }
  return {
    finish: () => {
      if (!settled && !finishing) {
        finishing = true;
        try {
          recognition.stop();
        } catch {
          done("unavailable");
        }
        if (!settled)
          timeout = setTimeout(() => {
            finalText = "";
            done("timeout");
            try {
              recognition.abort();
            } catch {}
          }, 8000);
      }
      return result;
    },
    abort: () => {
      finalText = "";
      done("aborted");
      try {
        recognition.abort();
      } catch {}
    },
  };
}
