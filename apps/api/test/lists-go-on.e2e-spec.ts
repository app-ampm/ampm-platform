import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { clearGround, listGround, type ListCase, type ListGround } from "./list-cases.js";
import { clientLists } from "./list-cases-clients.js";
import { hotelLists } from "./list-cases-hotels.js";
import { weddingLists } from "./list-cases-weddings.js";

const PLACES = [0, 1, 2, 3];
const NEVER_GIVEN = "Something else";

/** Every list goes on where its page ended, whatever became of the row that stood there. */
describe("Lists, page by page (e2e)", () => {
  let ground: ListGround;
  let lists: ListCase[];

  beforeAll(async () => {
    ground = await listGround();
    lists = [...hotelLists(ground), ...clientLists(ground), ...weddingLists(ground)];
  });
  afterAll(async () => clearGround(ground));

  /** Four rows of a list; the ids by their place in it. */
  async function four({ make, byId }: ListCase): Promise<string[]> {
    const made = new Map<number, string>();
    for (const place of byId === "newest first" ? PLACES.toReversed() : PLACES)
      made.set(place, (await make(place)).id);
    return PLACES.map((place) => made.get(place) ?? "");
  }

  /** What a check answered for each list, by the list's name. */
  async function ofEach<Seen>(
    which: readonly ListCase[],
    check: (list: ListCase) => Promise<Seen>,
  ): Promise<Record<string, Seen>> {
    const seen: Record<string, Seen> = {};
    for (const list of which) seen[list.name] = await check(list);
    return seen;
  }
  const allOf = <Seen>(which: readonly ListCase[], seen: Seen): Record<string, Seen> =>
    Object.fromEntries(which.map(({ name }) => [name, seen]));

  it("shows the third and the fourth row though the second has left the list", async () => {
    const seen = await ofEach(lists, async (list) => {
      const ids = await four(list);
      const first = await list.read({ limit: 2 });
      await list.leave(ids[1] ?? "");
      const second = await list.read({ limit: 2, cursor: first.nextCursor ?? NEVER_GIVEN });
      for (const id of ids) await list.leave(id);
      return [...first.rows, ...second.rows].map(({ id }) => ids.indexOf(id));
    });
    expect(seen).toEqual(allOf(lists, PLACES));
  });

  // The third and the fourth place are where some lists have rows without a value to be sorted by.
  it.each([0, 3])("shows each of four rows once that all stand at place %i", async (place) => {
    const seen = await ofEach(lists, async (list) => {
      const made = new Set<string>();
      for (const _ of PLACES) made.add((await list.make(place)).id);
      const shown = new Set<string>();
      let cursor: string | null = null;
      for (const _ of PLACES) {
        const page = await list.read({ limit: 1, ...(cursor ? { cursor } : {}) });
        for (const { id } of page.rows) if (made.has(id)) shown.add(id);
        cursor = page.nextCursor;
      }
      for (const id of made) await list.leave(id);
      return shown.size;
    });
    expect(seen).toEqual(allOf(lists, PLACES.length));
  });

  it("refuses a cursor that a list never gave", async () => {
    const readers = lists.filter(({ byId }) => byId === undefined);
    const wrong = [NEVER_GIVEN, "WyJhIl0", Buffer.from('["\\u0000","x"]').toString("base64url")];
    const seen = await ofEach(readers, async (list) =>
      Promise.all(
        wrong.map((cursor) =>
          list.read({ limit: 2, cursor }).then(
            () => "answered",
            (error: unknown) => (error instanceof Error ? error.message : "refused"),
          ),
        ),
      ),
    );
    expect(new Set(Object.values(seen).flat())).toEqual(new Set(["Validation failed"]));
  });
});
