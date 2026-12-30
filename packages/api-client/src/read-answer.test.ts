import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { readAnswer, readLeniently } from "./read-answer";

const guest = z.strictObject({ id: z.string(), tier: z.enum(["vip", "family"]) });
const page = z.strictObject({ items: z.array(guest), next: z.string().nullable() });
const event = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("call"), at: z.string() }),
  z.strictObject({ kind: z.literal("visit"), hotel: guest }),
]);
const either = z.union([
  z.strictObject({ name: z.string() }),
  z.strictObject({ code: z.number() }),
]);

describe("an answer of a newer API", () => {
  it("is read without what this app doesn't know, however deep it is", () => {
    const items = [{ id: "1", tier: "vip", seat: 4 }];
    expect(readLeniently(page, { items, next: null, total: 1 }).data).toEqual({
      items: [{ id: "1", tier: "vip" }],
      next: null,
    });
    const visit = { kind: "visit", by: "Asha", hotel: { id: "2", tier: "family", stars: 5 } };
    expect(readLeniently(event, visit).data).toEqual({
      kind: "visit",
      hotel: { id: "2", tier: "family" },
    });
    expect(readLeniently(z.array(either), [{ code: 7, more: true }]).data).toEqual([{ code: 7 }]);
  });

  it("leaves the answer itself as it was", () => {
    const answer = { items: [{ id: "1", tier: "vip", seat: 4 }], next: null };
    readLeniently(page, answer);
    expect(answer.items[0]).toHaveProperty("seat", 4);
  });

  it("asks for an update when it lacks something or says something else, and is told of", () => {
    const onOutdated = vi.fn();
    const items = [{ id: "1", tier: "gold" }, { id: "2", tier: "gold" }, { tier: "vip" }];
    const asked = {
      method: "GET",
      path: "/guests/0197a2b4-1111-7222-8333-944455556666/meals/12?search=Asha",
    };
    expect(() => readAnswer(page, { items, next: null }, asked, onOutdated)).toThrow(
      expect.objectContaining({ code: "app_outdated" }),
    );
    expect(onOutdated).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "UnreadableAnswer",
        message: "GET /guests/:id/meals/:id: items.*.tier invalid_value, items.*.id invalid_type",
      }),
    );
  });
});
