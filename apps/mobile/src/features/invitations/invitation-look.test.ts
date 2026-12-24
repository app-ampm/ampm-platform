import { aboutLine, channelsLine, lookOf, wordsFor } from "./invitation-look";

/* What an invitation is and how it goes out, as its family and the team both read it (D-338). */

describe("an invitation in a line", () => {
  it("says how it goes out in one order, whatever order they were ticked in", () => {
    expect(channelsLine(["sms", "print", "whatsapp"])).toBe(
      "WhatsApp, printed cards and text message",
    );
  });

  it("says what it is only where its name doesn't", () => {
    const channels = ["whatsapp"] as const;
    const about = (title: string, type: "save_the_date" | "reminder") =>
      aboutLine({ title, type, channels: [...channels] });
    expect(about("Save the date", "save_the_date")).toBe("WhatsApp.");
    expect(about("A week to go", "reminder")).toBe("Reminder. WhatsApp.");
  });
});

it("reads the words of a side, or those for everyone where both read the same", () => {
  const same = [{ side: "both", text: "Come!" }] as const;
  const own = [{ side: "groom", text: "The Mehtas invite you." }] as const;
  expect(wordsFor([...same], "bride")).toBe("Come!");
  expect(wordsFor([...own], "groom")).toBe("The Mehtas invite you.");
  expect(wordsFor([...own], "bride")).toBeNull();
});

it("is drawn as cards and envelopes until it has a picture", () => {
  expect(lookOf({ title: "Sangeet card" }).category).toBe("invitation");
});
