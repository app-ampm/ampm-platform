/** The page's own polite live region. */
export const LIVE_REGION_ID = "ampm-live-region";

/**
 * A region's first message waits this long: Safari skips text written into a region it has only
 * just been given. Later messages go straight in.
 */
export const FIRST_MESSAGE_DELAY_MS = 100;

/** Messages leave the region after this long, so it never holds a backlog for whoever comes next. */
export const MESSAGE_LIFETIME_MS = 7000;

/** Off screen but read: a live region hidden with display none or visibility hidden is not spoken. */
const VISUALLY_HIDDEN = "web:sr-only";

/**
 * What holds the region for words shown in `from`: the pop-up they stand in, else the page. While a
 * window with `aria-modal` is open Safari leaves everything beside it out, live regions included.
 */
const hostOf = (doc: Document, from: unknown): Element =>
  (from instanceof Element ? from.closest('[aria-modal="true"]') : null) ?? doc.body;

function liveRegion(host: Element): { readonly node: Element; readonly isNew: boolean } {
  const existing = [...host.children].find((child) => child.getAttribute("role") === "log");
  if (existing) return { node: existing, isNew: false };
  const doc = host.ownerDocument;
  const node = doc.createElement("div");
  if (host === doc.body) node.id = LIVE_REGION_ID;
  // A log: polite, and each addition is read on its own (not the whole region again).
  node.setAttribute("role", "log");
  node.setAttribute("aria-live", "polite");
  node.setAttribute("aria-relevant", "additions");
  node.className = VISUALLY_HIDDEN;
  host.appendChild(node);
  return { node, isNew: true };
}

/**
 * Speaks `message` politely on the web. Screen readers speak a change inside a live region that is
 * already on the page; a region inserted together with its text is not reliably spoken (MDN, ARIA
 * live regions), and that is how a toast or an offline banner appears. So every polite notice writes
 * into one region kept in the page (created on first use, outside React, so the server-rendered
 * markup never changes) instead of carrying its own. Words shown in a pop-up go into one kept in it,
 * for as long as it is there. Each message is a new line, so the same words twice are still a change.
 *
 *   announcePolitely("Offline. 3 updates queued. They sync when signal returns.");
 *   announcePolitely("We couldn’t save the note.", toast.current);
 */
export function announcePolitely(message: string, from?: unknown): void {
  const doc = globalThis.document;
  if (!doc?.body || message.length === 0) return;
  const { node, isNew } = liveRegion(hostOf(doc, from));
  const write = () => {
    const line = doc.createElement("div");
    line.textContent = message;
    node.appendChild(line);
    setTimeout(() => line.remove(), MESSAGE_LIFETIME_MS);
  };
  if (isNew) setTimeout(write, FIRST_MESSAGE_DELAY_MS);
  else write();
}
