import type { Page, Request } from "@playwright/test";

import { expect } from "./fixtures";

/*
 * A private link's secret (`/hotel-form#k=…`, `/rsvp#k=…`), watched while a test walks the pages: it goes to the API in
 * a POST body, and nowhere else.
 */

/** Every request the page sent, to any host (the API, the site itself, Turnstile), with its body. */
export function everyRequest(page: Page): Request[] {
  const seen: Request[] = [];
  page.on("request", (request) => seen.push(request));
  return seen;
}

interface Kept {
  readonly secret: string;
  /** The API's addresses that take the secret, in a POST body. */
  readonly routes: readonly string[];
}

/**
 * Checks no request sent the secret anywhere but in a POST body to `routes`: not in an address (the fragment, which
 * never leaves the browser, aside), not in a header (a Referer, Next's router state), and not to another host; and that
 * the page sent no referrer at all.
 */
export async function expectSecretKept(
  requests: readonly Request[],
  { secret, routes }: Kept,
): Promise<void> {
  expect(requests.length).toBeGreaterThan(0);
  for (const request of requests) {
    const address = new URL(request.url());
    address.hash = "";
    expect(address.href).not.toContain(secret);
    const headers = await request.allHeaders();
    expect(headers["referer"], request.url()).toBeUndefined();
    expect(Object.values(headers).join("\n")).not.toContain(secret);
    if ((request.postData() ?? "").includes(secret)) {
      expect(request.method()).toBe("POST");
      expect(routes).toContain(address.href);
    }
  }
}

/** What the tab keeps under a key. */
export function sessionStorageValue(page: Page, key: string): Promise<string | null> {
  return page.evaluate((name) => window.sessionStorage.getItem(name), key);
}
