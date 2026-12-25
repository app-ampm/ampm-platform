import { splitArea } from "./split-area";

/** Not in the menu's own file, so nobody waits for them who opens no wedding. */
const menu = splitArea(() => import("./team/wedding-menu"));

export const WeddingPageChips = menu.piece("WeddingPageChips");
export const WeddingPageList = menu.piece("WeddingPageList");
