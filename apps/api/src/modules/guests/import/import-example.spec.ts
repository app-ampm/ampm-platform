import { GUEST_IMPORT_EXAMPLE, guestImportField, guestImportPlan } from "@ampm/core";
import { expect, it } from "vitest";

import { columnsToMatch } from "./import-columns.js";
import { readGuestFile } from "./import-file.js";
import { planImport } from "./import-plan.js";

it("reads the example a family is sent, with every column matched and nothing to put right (D-360)", async () => {
  const lines = GUEST_IMPORT_EXAMPLE.map((cells) => cells.join(","));
  const { table } = await readGuestFile(Buffer.from(lines.join("\r\n")));
  const columns = columnsToMatch(table, guestImportField.options, []).map(
    ({ index, suggestion }) => ({ index, ...suggestion }),
  );
  expect(columns.every(({ field }) => field !== undefined)).toBe(true);
  const plan = guestImportPlan.parse({ columns, side: "both" });
  const { households, check } = planImport(table, plan, { tiers: [], functions: [] }, []);
  expect(check).toMatchObject({ households: 2, guests: 4, leftOut: 0, problems: [] });
  expect(check.lookalikes).toEqual([]);
  expect(households[0]).toMatchObject({ name: "Sethi", side: "groom" });
  const child = { firstName: "Vihaan", age: 8, ageBand: "child", city: "Jaipur" };
  expect(households[0]?.guests[2]).toMatchObject(child);
});
