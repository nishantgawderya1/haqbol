import { describe, it, expect } from "vitest";
import {
  newCase,
  numbers,
  parseAnswer,
  changeFact,
  addAccountTurn,
  calculation,
  fields,
  canApprove,
  approved,
  correctionField,
  isYes,
  isApproval,
} from "../src/domain";
describe("spoken numeric accounts", () => {
  it("understands Hindi, Devanagari digits and English numeric phrases", () => {
    expect(numbers("सात सौ रुपये")).toEqual([700]);
    expect(numbers("पांच हजार और तीन हजार रुपये")).toEqual([5000, 3000]);
    expect(numbers("₹७,४००")).toEqual([7400]);
    expect(numbers("twenty two days")).toEqual([22]);
    expect(numbers("seven hundred")).toEqual([700]);
    expect(parseAnswer("paid", "five hundred and three hundred").value).toBe(
      800,
    );
    expect(parseAnswer("days", "20 22 days").error).toBeTruthy();
    expect(numbers("five hundred and twenty three")).toEqual([523]);
  });
  it("requires disambiguation unless a correction is explicit", () => {
    expect(parseAnswer("days", "20 or 22 days").error).toBeTruthy();
    expect(parseAnswer("days", "बीस नहीं बाईस दिन").value).toBe(22);
    expect(
      parseAnswer("rate", "seven thousand not seven hundred").error,
    ).toBeTruthy();
    expect(parseAnswer("rate", "not seven hundred").error).toBeTruthy();
  });
  it("sums separate reported payments but rejects approximate inputs", () => {
    expect(parseAnswer("paid", "पांच हजार और फिर तीन हजार मिले").value).toBe(
      8000,
    );
    expect(parseAnswer("paid", "zero received").value).toBe(0);
    expect(parseAnswer("days", "around twenty two days").error).toBeTruthy();
    expect(parseAnswer("rate", "700 monthly").error).toBeTruthy();
    expect(parseAnswer("days", "half day").error).toBeTruthy();
    expect(parseAnswer("paid", "5000 नहीं 3000 मिले").error).toBeTruthy();
    expect(
      parseAnswer("paid", "5000 और 3000 कुल 8000 मिले").error,
    ).toBeTruthy();
    expect(
      parseAnswer("paid", "5000 on 12 November and 3000 on 15 November").error,
    ).toBeTruthy();
    expect(parseAnswer("rate", "700.50").error).toBeTruthy();
    expect(parseAnswer("rate", "1.5 lakh").error).toBeTruthy();
    expect(parseAnswer("rate", "पैंतीस हजार रुपये").value).toBe(35000);
    expect(parseAnswer("rate", "आठ सौ पचहत्तर रुपये").value).toBe(875);
    expect(
      parseAnswer("rate", "unknownnumberword हजार रुपये").error,
    ).toBeTruthy();
  });
  it("keeps unknown separate from zero and flags unsupported utterances", () => {
    expect(parseAnswer("paid", "पता नहीं")).toEqual({
      value: null,
      unknown: true,
    });
    expect(parseAnswer("rate", "I like tea").error).toBeTruthy();
    expect(parseAnswer("days", "-3").error).toBeTruthy();
    expect(isYes("haan lekin bais din")).toBe(false);
    expect(isYes("हाँ सही है")).toBe(true);
    expect(isYes("Yes, correct.")).toBe(true);
    expect(isYes("हाँ, सही है।")).toBe(true);
    expect(isYes("yes?")).toBe(false);
    expect(isApproval("do not approve")).toBe(false);
    expect(isApproval("मंजूर नहीं")).toBe(false);
    expect(isApproval("मंज़ूर है")).toBe(true);
    expect(isApproval("Approve?")).toBe(false);
  });
});
describe("verified arithmetic and approval lifecycle", () => {
  it("calculates only confirmed inputs, corrects 20 to 22, never subtracts disputed deductions", () => {
    let c = newCase();
    c = changeFact(c, "rate", 700, "confirmed", "t1");
    c = changeFact(c, "days", 20, "draft", "t2");
    c = changeFact(c, "paid", 8000, "confirmed", "t3");
    expect(calculation(c)).toBeNull();
    c = changeFact(c, "days", 20, "confirmed", "t2");
    expect(calculation(c)?.balance).toBe(6000);
    c = changeFact(c, "days", 22, "confirmed", "t4");
    c = changeFact(c, "deduction", "₹1000 disputed", "confirmed", "t5");
    expect(calculation(c)).toMatchObject({
      gross: 15400,
      payments: 8000,
      balance: 7400,
    });
    expect(
      c.history.some(
        (h) =>
          h.field === "days" && h.before.value === 20 && h.after.value === 22,
      ),
    ).toBe(true);
  });
  it("approval is tied to revision and an edit revokes it", () => {
    let c = newCase();
    c.turns = [
      {
        id: "t1",
        at: new Date().toISOString(),
        text: "account",
        field: "story",
      },
    ];
    for (const f of fields) c = changeFact(c, f, null, "unknown", "t1");
    expect(canApprove(c)).toBe(true);
    c.approvedRevision = c.revision;
    expect(approved(c)).toBe(true);
    c = changeFact(c, "days", 22, "draft", "t2");
    expect(approved(c)).toBe(false);
    expect(canApprove(c)).toBe(false);
    c.approvedRevision = c.revision;
    c = addAccountTurn(c, {
      id: "t3",
      at: new Date().toISOString(),
      text: "That is wrong",
      field: "review",
    });
    expect(approved(c)).toBe(false);
  });
  it("flags payments greater than daily earnings", () => {
    let c = newCase();
    for (const [f, v] of [
      ["days", 1],
      ["rate", 700],
      ["paid", 1000],
    ] as const)
      c = changeFact(c, f, v, "confirmed");
    expect(calculation(c)?.warning).toBeTruthy();
  });
  it("routes a mixed-language correction without treating it as approval", () => {
    expect(correctionField("haan lekin bais din")).toBe("days");
  });
});
