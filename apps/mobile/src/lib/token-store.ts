/*
 * The token store as TypeScript sees it: Metro takes token-store.web.ts for the web export and
 * token-store.native.ts on a phone or tablet (styling.md: platform differences in their own files).
 */
export { readStoredToken, storeToken, type TokenPersistence } from "./token-store.web";
