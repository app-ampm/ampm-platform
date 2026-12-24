import { splitArea } from "./split-area";

/** The clients' screens: a couple's portal and the hotels they look through. */
export const { screen: clientScreen, preload: preloadClient } = splitArea(
  () => import("./client-screens"),
);
