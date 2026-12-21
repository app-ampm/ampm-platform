import { describe, expect, it } from "vitest";

import { greetingNameOf } from "./greeting-name";

describe("the name a person is thanked by", () => {
  it("is their first name", () => {
    expect(greetingNameOf("Rekha Nair")).toBe("Rekha");
    expect(greetingNameOf("  Asha ")).toBe("Asha");
  });

  it("is the whole name when it opens with a title or an initial", () => {
    expect(greetingNameOf("Dr. Asha Rao")).toBe("Dr. Asha Rao");
    expect(greetingNameOf("Mrs Asha Rao")).toBe("Mrs Asha Rao");
    expect(greetingNameOf("R. Kumar")).toBe("R. Kumar");
    expect(greetingNameOf("K.S. Kumar")).toBe("K.S. Kumar");
  });
});
