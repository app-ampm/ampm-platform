import { describe, expect, it, vi } from "vitest";

import type { Principal } from "../../policy/principal.types.js";
import type { WeddingState } from "../../policy/wedding-state.js";
import type { ConfigService } from "../admin/config/config.service.js";
import { theOnlyOne, WeddingAbout } from "./wedding-about.service.js";
import type { WeddingProjectsRepository } from "./wedding-projects.repository.js";

type Row = WeddingState & { readonly id: string };

const LATER = new Date(Date.now() + 86_400_000);
const BEFORE = new Date(Date.now() - 86_400_000);
const wedding = (id: string, over: Partial<WeddingState> = {}): Row => ({
  id,
  status: "planning",
  clientAccessUntil: null,
  archivedAt: null,
  ...over,
});
const finished = (id: string, clientAccessUntil = LATER) =>
  wedding(id, { status: "closed", clientAccessUntil });
const PRINCIPAL = { type: "client", userId: "rhea" } as Principal;

function build(rows: readonly Row[], isOn = true) {
  const read = vi.fn(async () => rows);
  const weddings = { forClient: read, ofAccount: read } as unknown as WeddingProjectsRepository;
  const config = { getFresh: async () => ({ weddings: isOn }) } as unknown as ConfigService;
  return { read, about: new WeddingAbout(weddings, config) };
}

describe("theOnlyOne", () => {
  it("is the one ahead, or the finished one when that is all there is", () => {
    expect(theOnlyOne([finished("last"), wedding("next")])?.id).toBe("next");
    expect(theOnlyOne([finished("last")])?.id).toBe("last");
    expect(theOnlyOne([wedding("a", { status: "on_hold" })])?.id).toBe("a");
  });

  it("is nobody's guess when there are several, or none", () => {
    expect(theOnlyOne([wedding("a"), wedding("b")])).toBeNull();
    expect(theOnlyOne([finished("a"), finished("b")])).toBeNull();
    expect(theOnlyOne([])).toBeNull();
  });
});

describe("WeddingAbout (D-315)", () => {
  it("takes a family's only wedding when they don't say", async () => {
    expect(await build([wedding("a")]).about.forFamily(PRINCIPAL)).toBe("a");
    expect(await build([wedding("a"), wedding("b")]).about.forFamily(PRINCIPAL)).toBeNull();
  });

  it("takes the one that is named, and only one they still read", async () => {
    const { about } = build([wedding("a"), wedding("b"), finished("gone", BEFORE)]);
    expect(await about.forFamily(PRINCIPAL, "b")).toBe("b");
    for (const id of ["elsewhere", "gone"]) {
      await expect(about.forFamily(PRINCIPAL, id)).rejects.toMatchObject({ code: "not_found" });
      await expect(about.forAccount("acc", id)).rejects.toMatchObject({ code: "not_found" });
    }
  });

  it("knows of no wedding while they are switched off", async () => {
    const { about, read } = build([wedding("a")], false);
    expect(await about.forAccount("acc")).toBeNull();
    await expect(about.forAccount("acc", "a")).rejects.toMatchObject({ code: "not_found" });
    expect(read).not.toHaveBeenCalled();
  });

  it("has a new record join the only wedding ahead, one on hold too, and never a finished one (D-347)", async () => {
    const joined = (rows: readonly Row[], about?: string) =>
      build(rows).about.joinedBy("acc", about);
    expect(await joined([finished("last"), wedding("next")])).toBe("next");
    expect(await joined([wedding("held", { status: "on_hold" })])).toBe("held");
    expect(await joined([finished("last")])).toBeNull();
    expect(await joined([wedding("a"), wedding("b")])).toBeNull();
    expect(await joined([wedding("a"), wedding("b")], "b")).toBe("b");
    expect(await joined([wedding("a"), finished("last")], "last")).toBeNull();
    expect(await build([wedding("a")], false).about.joinedBy("acc")).toBeNull();
  });
});
