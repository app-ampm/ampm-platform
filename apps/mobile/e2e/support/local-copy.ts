/// <reference types="node" />
import { execFileSync } from "node:child_process";
import path from "node:path";

/*
 * The local copy the portal's browser tests run against. Never point it at a shared or production API: they turn the
 * weddings, the guests and the wedding day on.
 */

export const API_PORT = Number(process.env["PORTAL_E2E_API_PORT"] ?? 3922);
export const PORTAL_PORT = Number(process.env["PORTAL_E2E_PORT"] ?? 3432);
export const API_URL = `http://localhost:${API_PORT}`;
export const PORTAL_URL = `http://localhost:${PORTAL_PORT}`;

/** The repository's root, where `pnpm --filter api …` runs. */
export const REPO_ROOT = path.resolve(__dirname, "../../../..");

/** The seeded people the tests look through the eyes of (apps/api/prisma/seed.ts). */
export const PEOPLE = {
  admin: "local:admin",
  manager: "local:pm",
  sales: "local:sm",
  hotels: "local:ht",
  finance: "local:fa",
  guests: "local:rg",
  client: "local:client",
  /** Has yet to accept the privacy notice and the terms. */
  newcomer: "local:vc",
  /** Has yet to put their welcome away. */
  colleague: "local:hl",
} as const;
export type Person = keyof typeof PEOPLE;

/** Everybody's development token, minted by the API's own script and never printed. */
export function mintTokens(): Record<Person, string> {
  const mint = (subject: string): string => {
    const command = ["--silent", "--filter", "api", "dev:token", subject];
    const said = execFileSync("pnpm", command, { cwd: REPO_ROOT, encoding: "utf8" });
    const token = said.trim().split("\n").pop()?.trim();
    if (!token) throw new Error(`pnpm --filter api dev:token ${subject} gave no token`);
    return token;
  };
  return Object.fromEntries(
    Object.entries(PEOPLE).map(([person, subject]) => [person, mint(subject)]),
  ) as Record<Person, string>;
}

/** One call to the API as somebody; what it answers under `data`. */
export async function call(
  token: string,
  address: string,
  { method = "GET", body }: { readonly method?: string; readonly body?: object } = {},
): Promise<unknown> {
  const response = await fetch(`${API_URL}${address}`, {
    method,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    ...(body && { body: JSON.stringify(body) }),
  });
  if (!response.ok) throw new Error(`${address} answered ${response.status}`);
  return ((await response.json()) as { data: unknown }).data;
}
