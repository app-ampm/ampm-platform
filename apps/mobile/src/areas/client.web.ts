import type * as screens from "./client-screens";
import { CLIENT_SECTIONS, type ClientSection } from "./client-sections";
import { splitSide, type ScreensOf } from "./split-side";

/** The clients' screens: a couple's portal and the hotels they look through. */
export const {
  screen: clientScreen,
  preload: preloadClient,
  preloadAll: preloadAllOfClient,
} = splitSide<ScreensOf<typeof screens>, ClientSection>(CLIENT_SECTIONS, {
  home: () => import("./client/base"),
  hotels: () => import("./client/hotels"),
  talks: () => import("./client/talks"),
  wedding: () => import("./client/wedding"),
});
