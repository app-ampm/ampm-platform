/*
 * What keeps a private page out of pictures of the screen, as TypeScript sees it: Metro takes private-screen.web.ts for
 * the web export and private-screen.native.ts on a phone or tablet (styling.md: platform differences in their own files).
 */
export { usePrivateScreen } from "./private-screen.web";
