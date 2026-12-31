import { expect, test, type Page } from "@playwright/test";

import { open, settle } from "./support/portal";

/*
 * The portal with a keyboard and no mouse, as a screen reader's user has it too: past the menu, from page to page, and
 * through tabs and choices.
 */

/** What has the focus: its role or element, and its words. */
const focused = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const at = document.activeElement;
    const words = at?.getAttribute("aria-label") ?? at?.textContent ?? "";
    return `${at?.getAttribute("role") ?? at?.tagName.toLowerCase() ?? ""} ${words}`.trim();
  });

test("the first Tab offers the way past the menu, which leads to the page", async ({ page }) => {
  await open(page, "manager", "/weddings");
  const past = page.getByRole("link", { name: "Skip to the page" });
  await expect(past).not.toBeInViewport();
  await page.keyboard.press("Tab");
  await expect(past).toBeFocused();
  await expect(past).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await page.keyboard.press("Tab");
  expect(
    await page.evaluate(() => document.querySelector("main")?.contains(document.activeElement)),
  ).toBe(true);
});

test("a page that opens has the focus on its title, and Back on what opened it", async ({
  page,
}) => {
  await open(page, "manager", "/weddings");
  const wedding = page.getByRole("main").getByRole("link").first();
  const name = await wedding.getAttribute("aria-label");
  await wedding.focus();
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/weddings\/[\w-]+$/);
  await settle(page);
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await page.goBack();
  await settle(page);
  expect(await focused(page)).toContain(name ?? "no name");
});

test("the arrows go through tabs, and Enter opens one", async ({ page }) => {
  await open(page, "manager", "/tasks");
  const tabs = page.getByRole("main").getByRole("tablist").first().getByRole("tab");
  await tabs.first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(tabs.nth(1)).toBeFocused();
  await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
});
