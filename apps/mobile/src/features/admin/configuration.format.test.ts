import {
  configDescription,
  configLabel,
  formatConfigScalar,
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
