import { useEffect } from "react";

import type { Audience } from "@/navigation/routes";

import { preloadClient } from "./client.web";
import { preloadTeam } from "./team.web";

/** Once the page that asks is drawn, so the first screen never competes with it. */
export function useAreaAhead(audience: Audience): void {
  useEffect(() => {
    if (audience === "staff") preloadTeam();
    else preloadClient();
  }, [audience]);
}
