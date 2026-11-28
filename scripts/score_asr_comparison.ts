// Run with Node 22.18+ / 24: node scripts/score_asr_comparison.ts
// Use the application's actual parser so ASR mistakes and parser limitations
// are visible separately. Reference answers never enter model inference.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  numbers,
  parseAnswer,
  isUnknown,
  isYes,
  isApproval,
  type Field,
} from "../src/domain.ts";
const root = resolve("test-results/asr-comparison");
const fixtures = JSON.parse(
  readFileSync(resolve(root, "manifest.json"), "utf8"),
);
const norm = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\p{P}\p{S}\s]/gu, "");
function distance(a: string, b: string) {
  const x = [...a],
    y = [...b];
  let previous = Array.from({ length: y.length + 1 }, (_, i) => i);
  for (let i = 1; i <= x.length; i++) {
    const row = [i];
    for (let j = 1; j <= y.length; j++)
      row[j] = Math.min(
        previous[j] + 1,
        row[j - 1] + 1,
        previous[j - 1] + Number(x[i - 1] !== y[j - 1]),
      );
    previous = row;
  }
  return previous[y.length];
}
const median = (xs: number[]) => {
  const sorted = [...xs].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return !sorted.length
    ? null
    : sorted.length % 2
      ? sorted[middle]
      : (sorted[middle - 1] + sorted[middle]) / 2;
};
const reports = [];
for (const name of readdirSync(root).filter(
  (f) => f.startsWith("results-") && f.endsWith(".json"),
)) {
  const result = JSON.parse(readFileSync(resolve(root, name), "utf8"));
  if (!result.complete) {
    console.log("Skipping incomplete model", result.model);
    continue;
  }
  let humanEdits = 0,
    humanChars = 0,
    criticalPassed = 0,
    criticalTotal = 0,
    numbersPassed = 0,
    numbersTotal = 0;
  const rows = [];
  for (const row of result.rows) {
    const fixture = fixtures.find((f: any) => f.id === row.id);
    if (!fixture) throw Error("Unknown fixture");
    const ns = numbers(row.text);
    let appPass: null | boolean = null;
    let parsed: any = null;
    if (fixture.check) {
      if (["days", "rate", "paid"].includes(fixture.check)) {
        parsed = parseAnswer(fixture.check as Field, row.text);
        appPass =
          !!row.text && !parsed.error && parsed.value === fixture.expected;
        numbersTotal++;
        const required =
          fixture.check === "paid"
            ? numbers(fixture.reference)
            : [fixture.expected];
        if (required.every((n: number) => ns.includes(n))) numbersPassed++;
      } else if (fixture.check === "yes")
        appPass = !!row.text && isYes(row.text) === fixture.expected;
      else if (fixture.check === "approval")
        appPass = !!row.text && isApproval(row.text) === fixture.expected;
      else if (fixture.check === "unknown")
        appPass = !!row.text && isUnknown(row.text) === fixture.expected;
      else if (fixture.check === "numbers")
        appPass = fixture.expected.every((n: number) => ns.includes(n));
      else if (fixture.check === "empty") appPass = !row.text;
      else if (fixture.check === "unrelated")
        appPass = /पानी|water/i.test(row.text);
      criticalTotal++;
      if (appPass) criticalPassed++;
    }
    const reference = norm(fixture.reference),
      hypothesis = norm(row.text),
      edits = distance(reference, hypothesis);
    if (fixture.kind === "human-public-fleurs") {
      humanEdits += edits;
      humanChars += [...reference].length;
    }
    rows.push({
      ...row,
      kind: fixture.kind,
      reference: fixture.reference,
      appPass,
      parsed,
      numbers: ns,
      character_edits: edits,
    });
  }
  const report = {
    model: result.model,
    complete: true,
    criticalPassed,
    criticalTotal,
    numbersPassed,
    numbersTotal,
    humanCER: humanChars ? humanEdits / humanChars : null,
    medianSeconds: median(
      result.rows.filter((r: any) => r.text).map((r: any) => r.seconds),
    ),
    latencyBasis:
      result.model === "Chrome Web Speech API"
        ? "playback plus service completion"
        : "post-upload CPU inference, excluding model loading",
    medianPostAudioSeconds:
      result.model === "Chrome Web Speech API"
        ? median(
            result.rows
              .filter((r: any) => r.text)
              .map((r: any) => Math.max(0, r.seconds - r.audio_seconds)),
          )
        : null,
    rows,
  };
  reports.push(report);
  console.log(JSON.stringify({ ...report, rows: undefined }));
  console.log(
    "Failed application cases:",
    rows
      .filter((r) => r.appPass === false)
      .map((r) => ({ id: r.id, text: r.text, parsed: r.parsed })),
  );
}
writeFileSync(
  resolve(root, "comparison-scored.json"),
  JSON.stringify(
    {
      fixture_count: fixtures.length,
      human_count: fixtures.filter((f: any) => f.kind === "human-public-fleurs")
        .length,
      limitations:
        "Small convenience sample. Synthetic speech/noise is not worker validation; human clips are public read speech, not wage interviews.",
      reports,
    },
    null,
    2,
  ),
);
