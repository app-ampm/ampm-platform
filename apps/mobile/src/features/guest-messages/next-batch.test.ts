import { ALL, draftFor, isSendable, requestFrom, timeFaults, waysOf } from "./next-batch";

const NOW = new Date("2026-11-10T06:30:00.000Z"); // noon in India
const draft = draftFor({ channels: ["print", "whatsapp", "email"], type: "invitation" });
const at = (day: string, time: string) => ({ ...draft, isLater: true, day, time });

describe("the next batch (D-373)", () => {
  it("goes only by the ways AMPM sends, once the family said yes", () => {
    expect(waysOf({ channels: ["print", "email", "whatsapp"] })).toEqual(["whatsapp", "email"]);
    expect(isSendable({ status: "approved", channels: ["email"] })).toBe(true);
    expect(isSendable({ status: "review", channels: ["email"] })).toBe(false);
    expect(isSendable({ status: "approved", channels: ["print", "sms"] })).toBe(false);
  });

  it("opens on everybody, and a reminder on those who have still to answer", () => {
    expect(draft).toMatchObject({ channel: "whatsapp", side: ALL, unansweredOnly: false });
    expect(draftFor({ channels: ["email"], type: "reminder" })).toMatchObject({
      channel: "email",
      unansweredOnly: true,
    });
  });

  it.each([
    ["now", draft, {}],
    ["without a day and a time", at("", ""), { day: "Choose the day", time: expect.any(String) }],
    ["at night", at("2026-11-12", "22:15"), { time: "Choose a time between 09:00 and 21:00" }],
    ["in the past", at("2026-11-10", "11:00"), { day: "Choose a time that is still to come" }],
    ["at a time that is right", at("2026-11-12", "11:00"), {}],
  ])("knows what is wrong with going %s", (_when, given, faults) => {
    expect(timeFaults(given, NOW)).toEqual(faults);
  });

  it("asks the server for what was chosen, with India's time as the world's", () => {
    expect(requestFrom("i-1", draft, NOW)).toEqual({
      invitationId: "i-1",
      channel: "whatsapp",
      side: null,
      language: null,
      unansweredOnly: false,
      again: false,
      othersRead: null,
      sendAt: null,
    });
    const chosen = { ...at("2026-11-12", "11:00"), side: "groom", language: "hi" } as const;
    expect(requestFrom("i-1", chosen, NOW)).toMatchObject({
      side: "groom",
      language: "hi",
      sendAt: "2026-11-12T05:30:00.000Z",
    });
    expect(requestFrom("i-1", at("2026-11-12", ""), NOW)).toBeNull();
  });
});
