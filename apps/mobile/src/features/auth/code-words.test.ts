import { codeWords } from "./code-words";

describe("codeWords (D-442)", () => {
  it.each([
    [
      ["whatsapp", "email"] as const,
      "Enter the code we sent on WhatsApp and by email, to the details AMPM has for you.",
    ],
    [
      ["sms", "email"] as const,
      "Enter the code we sent by text message and by email, to the details AMPM has for you.",
    ],
    [["whatsapp"] as const, "Enter the code we sent on WhatsApp, to the number AMPM has for you."],
    [["email"] as const, "Enter the code we sent to the email AMPM has for you."],
    [[] as const, "Enter the code below."],
  ])("says where to look for a code sent by %j", (by, words) => {
    expect(codeWords(by)).toBe(words);
  });

  it("points somebody who typed a mobile to their email while no code goes to mobiles", () => {
    expect(codeWords(["email"], "phone")).toBe(
      "Enter the code we sent to the email AMPM has for you. If it doesn’t come, press Change and use your email.",
    );
    expect(codeWords(["email"], "email")).toBe(codeWords(["email"]));
    expect(codeWords(["whatsapp", "email"], "phone")).toBe(codeWords(["whatsapp", "email"]));
  });
});
