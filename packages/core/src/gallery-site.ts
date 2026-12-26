/**
 * The site a link leads to, as somebody would say it: read before the link is opened. Worked out by hand, since the
 * engine of the phones reads no more of an address than its whole.
 *
 * @example
 * siteOf("https://www.photos.example.com/rhea?x=1"); // "photos.example.com"
 */
export const siteOf = (url: string): string =>
  (/^https:\/\/(?:www\.)?([^/:?#]+)/i.exec(url)?.[1] ?? url).toLowerCase();
