/**
 * The client portal's address, as the build wrote it in; locally the Expo dev server's. By itself, since the bar of every
 * page links there: `env.ts`, which checks it as the site starts, brings the whole of what checking takes (D-468).
 */
export const PORTAL_ADDRESS = process.env.NEXT_PUBLIC_PORTAL_URL ?? "http://localhost:8082";
