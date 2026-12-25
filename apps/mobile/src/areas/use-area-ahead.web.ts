import { useEffect } from "react";

import type { Audience } from "@/navigation/routes";

import { preloadSide } from "./preload-side";

/** Once the page that asks is drawn, so the first screen never competes with it. */
export function useAreaAhead(audience: Audience): void {
  useEffect(() => preloadSide(audience), [audience]);
}
