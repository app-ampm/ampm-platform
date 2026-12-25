/*
 * A link whose secret arrives in the URL's fragment (`/hotel-form#k=hfl_…`, `/rsvp#k=rvl_…`), which never
 * reaches a server or a Referer header, and what the tab keeps of it (D-189 §5, §8; D-364). The page moves
 * the secret out of the address bar at once (history.replaceState), and tells Next's router the new address
 * too, since the router keeps its own copy of the URL and writes it back on a refresh; so the secret is not
 * copied, bookmarked or shown on screen. It is kept in this tab's sessionStorage, so a reload still opens the
 * page, and goes when the tab closes; nothing is written to localStorage or a cookie.
 *
 * Next's router hears the new address through the history API it hooks (Next's shallow routing:
 * replaceState with no state of its own), not router.replace: called while the page hydrates,
 * router.replace committed the router's old address and Next wrote the link back.
 */

/** The part of sessionStorage the page uses; any call may throw where the browser refuses storage. */
export type SessionStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** The browser the link handling reads and changes, handed in so tests can stand in for it. */
export interface LinkHost {
  readonly location: Pick<Location, "hash" | "pathname" | "search">;
  readonly history: Pick<History, "state" | "replaceState">;
  /** The tab's sessionStorage, or null where the browser refuses it. */
  readonly storage: SessionStore | null;
  /**
   * Tells the page's router the address the tab now shows, so the router never writes the link back: it
   * keeps its own copy of the URL, which the replaceState above does not reach on the page's first render.
   */
  readonly syncRouter?: ((url: string) => void) | undefined;
}

/** What the tab keeps under a key; null for nothing, or where the browser refuses storage. */
export function readKept(storage: SessionStore | null, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** Keeps a value for this tab, or with null forgets it. */
export function keep(storage: SessionStore | null, key: string, value: string | null): void {
  try {
    if (value === null) storage?.removeItem(key);
    else storage?.setItem(key, value);
  } catch {
    // Storage refused (a private window's quota, a blocked site): the page keeps the value in memory.
  }
}

/**
 * The secret in a fragment (`#k=…`), or null when there is none.
 *
 * @example
 * linkFromHash("#k=rvl_abc"); // "rvl_abc"
 */
export function linkFromHash(hash: string): string | null {
  const secret = new URLSearchParams(hash.replace(/^#/, "")).get("k");
  return secret === null || secret === "" ? null : secret;
}

/**
 * The link this tab opens: the one in the address bar, which is then moved out of it and kept under `key`, or
 * else the one kept from before a reload. Null when the tab has neither. Another link than the one kept is
 * another person's as far as the page knows, so whatever the tab kept with the old one (`andForget`) goes.
 *
 * @example
 * const secret = takeTabLink(browserLinkHost(), { key: "ampm.rsvp.link", andForget: ["ampm.rsvp.session"] });
 */
export function takeTabLink(
  host: LinkHost,
  { key, andForget }: { readonly key: string; readonly andForget: readonly string[] },
): string | null {
  const fromAddress = linkFromHash(host.location.hash);
  if (fromAddress === null) return readKept(host.storage, key);
  const address = host.location.pathname + host.location.search;
  // The entry keeps the router's own state, so back and forward still work until the router writes it.
  host.history.replaceState(host.history.state, "", address);
  host.syncRouter?.(address);
  if (readKept(host.storage, key) !== fromAddress)
    for (const other of andForget) keep(host.storage, other, null);
  keep(host.storage, key, fromAddress);
  return fromAddress;
}

/** The tab's sessionStorage, or null where reading it throws (storage blocked for the site). */
export function tabStorage(): SessionStore | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * Tells Next's router the address the tab shows, through the history API it hooks: a replaceState with no
 * state of its own, which Next takes as the router's new address while keeping its own state for the
 * entry. Deferred to the next task: on the page's first render the form's effects run before the
 * router's, which hook the history API.
 */
function syncNextRouter(url: string): void {
  setTimeout(() => window.history.replaceState(null, "", url), 0);
}

/**
 * The real browser, for the page, with Next's router told of every address change; call it only in the
 * browser (an effect), never while rendering on the server.
 */
export function browserLinkHost(): LinkHost {
  return {
    location: window.location,
    history: window.history,
    storage: tabStorage(),
    syncRouter: syncNextRouter,
  };
}
