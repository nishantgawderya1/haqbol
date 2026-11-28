import { describe, it, expect } from "vitest";
import { hindiNumber } from "../src/hindiNumbers";
import { confirmReply, spokenSummary, spokenValue } from "../src/conversation";
import { newCase, changeFact } from "../src/domain";
describe("Hindi wage read-backs", () => {
  it("reads the corrected wage example in Hindi words without changing case figures", () => {
    let c = newCase();
    for (const [field, value] of [
      ["rate", 700],
      ["days", 22],
      ["paid", 8000],
    ] as const)
      c = changeFact(c, field, value, "confirmed");
    const original = JSON.stringify(c),
      reply = spokenSummary(c, "hi");
    expect(reply).toContain("पंद्रह हज़ार चार सौ");
    expect(reply).toContain("सात हज़ार चार सौ");
    expect(reply).toContain("बाईस दिन");
    expect(JSON.stringify(c)).toBe(original);
  });
  it("keeps unknown distinct from a reported zero", () => {
    expect(confirmReply("paid", null, "hi")).toContain("अभी साफ़ नहीं");
    expect(spokenValue(0, "paid", "hi")).toBe("शून्य रुपये");
    expect(confirmReply("days", 22, "hi")).toContain(
      "आपने कुल बाईस दिन काम किया था",
    );
  });
  it("covers Indian place values and negative balances explicitly", () => {
    expect(hindiNumber(10000000)).toBe("एक करोड़");
    expect(hindiNumber(199999)).toBe("एक लाख निन्यानवे हज़ार नौ सौ निन्यानवे");
    expect(hindiNumber(-400)).toBe("माइनस चार सौ");
    expect(hindiNumber(0)).toBe("शून्य");
  });
});
