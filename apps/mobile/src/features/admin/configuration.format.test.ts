import {
  configDescription,
  configLabel,
  formatConfigScalar,
  storedLines,
  prettifyIdentifier,
  toConfigEntries,
} from "./configuration.format";

describe("configuration.format", () => {
  it("prettifies dotted and camelCase identifiers", () => {
    expect(prettifyIdentifier("staffMinutes")).toBe("Staff minutes");
    expect(prettifyIdentifier("hotel.verification_policy")).toBe("Hotel verification policy");
    expect(prettifyIdentifier("")).toBe("");
  });

  it("names a stored setting in plain words, and an unknown one from its key", () => {
    expect(configLabel("session.idle_timeouts")).toBe("Signed out after");
    expect(configLabel("hotel_form.policy")).toBe("The hotel form");
    expect(configLabel("storage.disk_guard")).toBe("Space on the server");
    expect(configLabel("brand.new_key")).toBe("Brand new key");
    expect(configDescription("brand.new_key")).toBe("");
  });

  it("renders a value by type", () => {
    expect(formatConfigScalar(true)).toBe("On");
    expect(formatConfigScalar(false)).toBe("Off");
    expect(formatConfigScalar(90)).toBe("90");
    expect(formatConfigScalar("negotiation")).toBe("negotiation");
    expect(formatConfigScalar(["a", "b"])).toBe("a, b");
    expect(formatConfigScalar([])).toBe("—");
    expect(formatConfigScalar("")).toBe("—");
    expect(formatConfigScalar({ isOpen: true, label: "Sales" })).toBe("Is open: On. Label: Sales");
  });

  it("leaves out the messages, which have a page of their own", () => {
    const entries = toConfigEntries([
      { key: "notification.templates", value: {} },
      { key: "feature.flags", value: {} },
    ]);
    expect(entries).toEqual([{ key: "feature.flags", value: {} }]);
  });
});

describe("storedLines", () => {
  it("writes a question and a ready-made reply as somebody reads them", () => {
    const question = {
      key: "wedding_style",
      label: "What kind of wedding are they planning?",
      kind: "choice",
      options: ["Intimate", "Grand"],
    };
    expect(
      storedLines([question, { title: "On it", body: "I am looking into this now." }]),
    ).toEqual([
      { name: question.label, detail: "One of these: Intimate, Grand" },
      { name: "On it", detail: "I am looking into this now." },
    ]);
  });

  it("gives any other value as it is, and says when a list is empty", () => {
    expect(storedLines(["a", 2])).toEqual([{ name: "a" }, { name: "2" }]);
    expect(storedLines(90)).toEqual([{ name: "90" }]);
    expect(storedLines([])).toEqual([{ name: "None" }]);
  });
});
