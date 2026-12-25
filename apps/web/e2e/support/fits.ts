import { expect, type Page } from "@playwright/test";

/*
 * What a page must hold to at any width (AC-16.1): nothing wider than the window, and nothing to press that is smaller
 * than a fingertip.
 */

const TOUCH = 44;

/** The page doesn't scroll sideways; `at` names it for whoever reads a failure. */
export async function expectNoSidewaysScroll(page: Page, at: string): Promise<void> {
  const [content = 0, window = 0] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ]);
  expect(content, `${at} is wider than the window`).toBeLessThanOrEqual(window);
}

/** Everything a finger can press is at least 44 pixels each way; a hidden radio is pressed by its label. */
export async function expectTouchable(page: Page, at: string): Promise<void> {
  const small = await page.evaluate((touch) => {
    const targets = document.querySelectorAll("main a, main button, main summary, main input");
    return [...targets].flatMap((element) => {
      const label = element instanceof HTMLInputElement ? element.labels?.[0] : null;
      const isChoice = element instanceof HTMLInputElement && element.type === "radio";
      const target = isChoice && label ? label : element;
      const { width, height } = target.getBoundingClientRect();
      // Half a pixel is a browser's rounding. Nothing at all is not on the page.
      const isLarge = width > touch - 0.5 && height > touch - 0.5;
      if (isLarge || width === 0 || height === 0) return [];
      const name = target.getAttribute("aria-label") ?? target.textContent ?? "";
      return [`${name.trim()} is ${Math.round(width)} by ${Math.round(height)}`];
    });
  }, TOUCH);
  expect(small, `too small to press, ${at}`).toEqual([]);
}
