import { describe, expect, it } from "vitest";

import { safeWords } from "./safe-words.js";

describe("safeWords", () => {
  it("keeps only the last line of a failed query, which quotes the values before it", () => {
    const text =
      'PrismaClientKnownRequestError: \nInvalid `prisma.user.create()` invocation:\n{ name: "Asha" }\n\nUnique constraint failed';
    expect(safeWords(text)).toBe("Unique constraint failed");
  });

  it("leaves any other error's words, without the people in them", () => {
    expect(safeWords("TypeError: x is undefined")).toBe("TypeError: x is undefined");
    expect(safeWords("no mailbox for asha@example.com")).toBe("no mailbox for [email]");
  });
});
