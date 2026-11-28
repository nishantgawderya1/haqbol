import { describe, it, expect } from "vitest";
import { parseAnswer, isNo, isApproval, isYes } from "../src/domain";
describe("recognised Hindi and Hinglish answers", () => {
  it("keeps spoken refusal separate from confirmation and approval", () => {
    for (const answer of [
      "नहीं, यह सही नहीं है।",
      "नहीं मंजूर नहीं है",
      "No, that is wrong.",
    ]) {
      expect(isNo(answer)).toBe(true);
      expect(isYes(answer)).toBe(false);
      expect(isApproval(answer)).toBe(false);
    }
    expect(isNo("नहीं, बीस नहीं बाईस दिन")).toBe(false);
    expect(isNo("हाँ सही है")).toBe(false);
  });
  it("accepts ordinary context without changing the recognised number", () => {
    expect(
      parseAnswer("days", "मैंने construction site पर 22 दिन काम किया").value,
    ).toBe(22);
    expect(
      parseAnswer("days", "मैंने कंस्ट्रक्शन साइट पर 22 दिन काम किया").value,
    ).toBe(22);
    expect(parseAnswer("rate", "700 रुपे").value).toBe(700);
    expect(parseAnswer("rate", "मेरा डेली रेट 700 रुपए तय हुआ था").value).toBe(
      700,
    );
  });
  it("distinguishes the per-day unit from a second amount", () => {
    expect(parseAnswer("rate", "एक दिन के 650 रुपए तय हुए थे").value).toBe(650);
    expect(parseAnswer("rate", "one day 700 rupees").value).toBe(700);
    expect(parseAnswer("days", "एक दिन").value).toBe(1);
    expect(
      parseAnswer("rate", "एक दिन 650 और एक दिन 700 रुपये").error,
    ).toBeTruthy();
  });
  it("keeps an explicitly affirmed day count apart from its rejected alternative", () => {
    expect(parseAnswer("days", "I worked 22 days, not 20 days").value).toBe(22);
    expect(parseAnswer("days", "I worked 20 days, not 22 days").value).toBe(20);
    expect(parseAnswer("paid", "5000 not 3000 rupees").error).toBeTruthy();
    expect(parseAnswer("days", "20 नहीं, 20 दिन काम किया").error).toBeTruthy();
    expect(
      parseAnswer("days", "I worked 22 days not 22 days").error,
    ).toBeTruthy();
    expect(
      parseAnswer("rate", "seven thousand not seven hundred").error,
    ).toBeTruthy();
  });
  it("does not repair misheard number words or silently accept partial numbers", () => {
    expect(parseAnswer("rate", "साथ सौ रुपये").error).toBeTruthy();
    expect(parseAnswer("rate", "seven hundrid rupees").error).toBeTruthy();
    expect(parseAnswer("days", "पैंटीस दिन").error).toBeTruthy();
  });
});
