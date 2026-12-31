import { useEffect } from "react";

import type { Ground } from "@ampm/ui";

import { keepLastGround } from "@/lib/last-ground";

const everywhere = (): Ground => "night";

/**
 * What the page at an address stands on: obsidian, for the team as for everybody else (docs/design/dusk.md §1). The
 * light ground the team's pages had until Dusk goes with the last step of the rebrand; until then this is the one
 * place that names a page's ground.
 *
 *   const groundAt = useGroundAt();
 *   <PageGround ground={groundAt(pathname)}>…</PageGround>
 */
export function useGroundAt(): (pathname: string) => Ground {
  return everywhere;
}

/** Clears the note of a light ground that a device may still hold from before Dusk. */
export function useKeepGround(): void {
  useEffect(() => {
    keepLastGround("night");
  }, []);
}
