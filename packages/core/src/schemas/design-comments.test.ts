import { describe, expect, it } from "vitest";

import {
  awaitsAmpm,
  designCommentCreate,
  designThreads,
  type DesignComment,
} from "./design-comments";

const id = (last: number) => `0192f3a0-7d3e-7b1a-9c2f-00000000000${last}`;
const PIN = { pictureId: id(9), x: 0.5, y: 0.25 };

const comment = (last: number, extra: Partial<DesignComment> = {}): DesignComment => ({
  id: id(last),
  body: `Comment ${last}`,
  author: { name: "Rhea", side: "client" },
  createdAt: "2026-12-23T10:00:00.000Z",
  pin: null,
  replyTo: null,
  ...extra,
});
const fromAmpm = { author: { name: "Ishaan", side: "ampm" } } as const;

describe("writing about a design", () => {
  it("is about all of it, and answers nothing, until it says otherwise", () => {
    expect(designCommentCreate.parse({ body: " Lovely " })).toEqual({
      body: "Lovely",
      pin: null,
      replyTo: null,
    });
  });

  it("points inside a picture: 0 to 1 across and down (AC-09.5)", () => {
    const at = (x: number, y: number) =>
      designCommentCreate.safeParse({ body: "Here", pin: { ...PIN, x, y } }).success;
    expect(at(0, 1)).toBe(true);
    expect(at(1.001, 0.5)).toBe(false);
    expect(at(0.5, -0.001)).toBe(false);
    expect(at(Number.NaN, 0.5)).toBe(false);
  });

  it("a reply points nowhere itself", () => {
    const reply = { body: "Yes", replyTo: id(1) };
    expect(designCommentCreate.safeParse(reply).success).toBe(true);
    expect(designCommentCreate.safeParse({ ...reply, pin: PIN }).success).toBe(false);
  });
});

describe("the threads of a version", () => {
  const said = [
    comment(1, { pin: PIN }),
    comment(2),
    comment(3, { ...fromAmpm, replyTo: id(1) }),
    comment(4, { pin: PIN }),
    comment(5, { replyTo: id(1) }),
    comment(6, { ...fromAmpm, replyTo: id(4) }),
  ];

  it("number the pins in the order they were put, and only them", () => {
    expect(designThreads(said).map(({ number }) => number)).toEqual([1, null, 2]);
  });

  it("keep each reply under its comment, the oldest first", () => {
    const [first] = designThreads(said);
    expect(first?.replies.map((reply) => reply.id)).toEqual([id(3), id(5)]);
  });

  it("wait for AMPM while the family has the last word", () => {
    expect(designThreads(said).map(awaitsAmpm)).toEqual([true, true, false]);
  });
});
