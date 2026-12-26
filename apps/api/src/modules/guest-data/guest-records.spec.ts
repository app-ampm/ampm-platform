import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { EVERY_RECORD } from "./guest-records.js";

const SRC = join(import.meta.dirname, "../..");
const schema = readFileSync(join(SRC, "../prisma/schema.prisma"), "utf8");

/** Every table with a column that names a guest or a household, by its Prisma name and its own. */
function tablesOfGuests(): { readonly model: string; readonly table: string }[] {
  return [...schema.matchAll(/^model (\w+) \{(.*?)^\}/gms)].flatMap(([, model = "", body = ""]) => {
    const isOfGuests = /@map\("(?:\w+_)?(?:guest_id|family_group_id)"\)/.test(body);
    const table = /@@map\("(\w+)"\)/.exec(body)?.[1] ?? "";
    return isOfGuests || model === "FamilyGroup" ? [{ model, table }] : [];
  });
}

const records = globSync("modules/**/*.record.ts", { cwd: SRC }).map((file) =>
  readFileSync(join(SRC, file), "utf8"),
);

/** Whether a record writes to it: by Prisma, or in SQL. */
const isKnown = ({ model, table }: { readonly model: string; readonly table: string }): boolean => {
  const delegate = `${model.charAt(0).toLowerCase()}${model.slice(1)}`;
  return records.some((source) => new RegExp(`\\.${delegate}\\.|UPDATE ${table}\\b`).test(source));
};

describe("the records of a guest (AC-27.2, D-394)", () => {
  it("know every table that names a guest or a household", () => {
    const tables = tablesOfGuests();
    expect(tables.length).toBeGreaterThan(12);
    expect(tables.filter((table) => !isKnown(table)).map(({ table }) => table)).toEqual([]);
  });

  it("are all gone through, the identity documents last", () => {
    const written = records.flatMap(
      (source) => /export class (\w+Record) extends/.exec(source)?.[1] ?? [],
    );
    const used = EVERY_RECORD.map(({ name }) => name);
    expect(used.toSorted()).toEqual(written.toSorted());
    expect(used.at(-1)).toBe("IdentityRecord");
  });
});
