import { errors, isAppError } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { databaseRefusal } from "./database-refusal.js";

/** A failure as Prisma passes one on from PostgreSQL. */
function refused(code: string, prismaCode = "P2010"): Error {
  const cause = { originalCode: code, code, kind: "postgres" };
  const meta = { driverAdapterError: { name: "DriverAdapterError", cause } };
  return Object.assign(new Error("Raw query failed"), { code: prismaCode, meta });
}

describe("a limit of the database that ran out", () => {
  it.each(["P2010", "P2039"])("is told apart for a row somebody else holds (%s)", (prismaCode) => {
    const refusal = databaseRefusal(refused("55P03", prismaCode));
    expect(refusal?.limit).toBe("lock");
    expect(refusal?.answer).toMatchObject({
      ...{ code: "unavailable", status: 503, retryAfterSeconds: 5 },
      message: "Somebody else is changing this right now. Try again in a moment.",
    });
  });

  it("asks to try again when two changes waited for each other", () => {
    expect(databaseRefusal(refused("40P01"))?.limit).toBe("lock");
  });

  it.each([
    ["a statement that took too long", refused("57014"), "statement"],
    ["a full pool", new Error("timeout exceeded when trying to connect"), "connection"],
    [
      "a transaction over its time",
      Object.assign(new Error("…"), { code: "P2028" }),
      "transaction",
    ],
  ])("is told apart for %s", (_, failure, limit) => {
    const refusal = databaseRefusal(failure);
    expect(refusal?.limit).toBe(limit);
    expect(refusal?.answer.message).toBe("AMPM is very busy right now. Try again in a moment.");
    expect(isAppError(refusal?.answer) && refusal.answer.status).toBe(503);
  });

  it.each([
    refused("23505"),
    Object.assign(new Error("Unique"), { code: "P2002", meta: { target: ["email"] } }),
    new Error("something else"),
    errors.notFound(),
    "text",
    null,
    undefined,
  ])("is not made of any other failure (%#)", (failure) => {
    expect(databaseRefusal(failure)).toBeUndefined();
  });
});
