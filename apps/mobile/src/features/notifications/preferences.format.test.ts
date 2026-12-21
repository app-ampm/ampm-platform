import { AppError, type TopicChannelState } from "@ampm/core";

import { channelNote, channelsLine, saveFailure, topicCopy } from "./preferences.format";

const state = (
  channel: TopicChannelState["channel"],
  enabled = true,
  locked = false,
): TopicChannelState => ({ channel, enabled, locked });

describe("channelsLine", () => {
  it("lists the ways a topic reaches them, as in a sentence", () => {
    expect(channelsLine([state("in_app"), state("email")])).toBe("In the app and email");
    expect(channelsLine([state("in_app", false), state("email"), state("push")])).toBe(
      "Email and phone",
    );
    expect(channelsLine([state("in_app"), state("email"), state("whatsapp")])).toBe(
      "In the app, email and WhatsApp",
    );
  });

  it("says when it is off", () => {
    expect(channelsLine([state("in_app", false)])).toBe("Off");
    expect(channelsLine([])).toBe("Off");
  });
});

describe("why a switch does not move", () => {
  it("says WhatsApp waits for their yes, and nothing where nothing is locked", () => {
    expect(channelNote(state("whatsapp", false, true), false)).toBe(
      "Say yes to WhatsApp on this page first.",
    );
    expect(channelNote(state("email"), false)).toBeUndefined();
  });

  it("leaves a mandatory topic to say why once, under its name", () => {
    expect(channelNote(state("in_app", true, true), true)).toBeUndefined();
  });
});

describe("a topic and a refusal in words", () => {
  it("uses the catalogue's name, and the key of a topic it does not know", () => {
    expect(topicCopy("requests").label).toBe("Your enquiries");
    expect(topicCopy("horoscopes")).toEqual({ label: "horoscopes", description: "" });
  });

  it("passes on why the API refused, and is plain about anything else", () => {
    expect(saveFailure(new AppError("conflict", "These cannot be off"))).toBe(
      "These cannot be off",
    );
    expect(saveFailure(new Error("boom"))).toBe("That didn’t save. Try again.");
  });
});
