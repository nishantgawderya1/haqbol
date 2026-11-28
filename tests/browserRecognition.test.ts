import { afterEach, describe, expect, it, vi } from "vitest";
import {
  beginBrowserRecognition,
  browserRecognitionAvailable,
} from "../src/browserRecognition";
class FakeRecognition {
  static latest: FakeRecognition;
  lang = "";
  continuous = false;
  interimResults = false;
  maxAlternatives = 1;
  onresult: any;
  onerror: any;
  onend: any;
  stop = vi.fn();
  abort = vi.fn();
  start = vi.fn();
  constructor() {
    FakeRecognition.latest = this;
  }
}
function setup() {
  vi.stubGlobal("window", { webkitSpeechRecognition: FakeRecognition });
  vi.stubGlobal("navigator", { userAgent: "Mozilla Chrome/140.0" });
  return beginBrowserRecognition({} as MediaStreamTrack, "hi");
}
function words(text: string) {
  FakeRecognition.latest.onresult({
    resultIndex: 0,
    results: [{ isFinal: true, 0: { transcript: text } }],
  });
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
describe("browser recognition sessions", () => {
  it("offers supplied-track recognition only on the tested desktop Chrome API", () => {
    setup();
    for (const userAgent of [
      "Chrome/134.0",
      "Chrome/140.0 Edg/140.0",
      "Android Chrome/140.0",
    ]) {
      vi.stubGlobal("navigator", { userAgent });
      expect(browserRecognitionAvailable()).toBe(false);
    }
  });
  it("uses the supplied track and stops once even when finish is called twice", async () => {
    const s = setup();
    expect(browserRecognitionAvailable()).toBe(true);
    words("22 दिन");
    const a = s.finish(),
      b = s.finish();
    FakeRecognition.latest.onend();
    expect(await a).toEqual({ text: "22 दिन", error: undefined });
    expect(await b).toEqual(await a);
    expect(FakeRecognition.latest.stop).toHaveBeenCalledTimes(1);
  });
  it("never returns a partial transcript after a service error or early end", async () => {
    let s = setup();
    words("हाँ सही है");
    FakeRecognition.latest.onerror({ error: "network" });
    expect(await s.finish()).toEqual({ text: "", error: "network" });
    s = setup();
    words("20 दिन");
    FakeRecognition.latest.onend();
    expect(await s.finish()).toEqual({ text: "", error: "ended-early" });
  });
  it("bounds the post-recording wait and discards incomplete output", async () => {
    vi.useFakeTimers();
    const s = setup();
    words("20 दिन");
    const done = s.finish();
    await vi.advanceTimersByTimeAsync(8000);
    expect(await done).toEqual({ text: "", error: "timeout" });
  });
  it("cancels without returning captured text", async () => {
    const s = setup();
    words("हाँ");
    s.abort();
    expect(await s.finish()).toEqual({ text: "", error: "aborted" });
  });
});
