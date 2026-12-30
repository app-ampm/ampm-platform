import { expect, type Page } from "@playwright/test";

import type { Person } from "./local-copy";

const fromSetup = (name: string): Record<string, string> => {
  const said = process.env[name];
  if (!said) throw new Error("Run the tests through playwright.config.ts");
  return JSON.parse(said) as Record<string, string>;
};

/** Waits until the page has asked for all it shows and stopped moving. */
export async function settle(page: Page): Promise<void> {
  await expect(page.getByRole("heading").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.waitForFunction(() =>
    document.getAnimations().every((animation) => animation.playState !== "running"),
  );
}

/** Opens a page as somebody. A page of a record names it in braces: `/weddings/{wedding}`. */
export async function open(page: Page, person: Person | "visitor", address: string): Promise<void> {
  if (person !== "visitor") {
    const token = fromSetup("PORTAL_E2E_TOKENS")[person] ?? "";
    await page.addInitScript((kept) => localStorage.setItem("ampm.accessToken", kept), token);
  }
  const records = fromSetup("PORTAL_E2E_RECORDS");
  const path = address.replace(/\{(\w+)\}/, (_, name: string) => records[name] ?? "");
  await page.goto(path);
  await settle(page);
  // The page itself was read, not another it sent them to, or one that says that it can't show it.
  // At a desk, a list may open its first record beside it.
  expect(new URL(page.url()).pathname).toContain(path);
  await expect(page.getByText(/couldn’t load|went wrong|no longer here/i)).toHaveCount(0);
}
