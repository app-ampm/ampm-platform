import type { Href } from "expo-router";

import { useMe } from "@ampm/api-client";

import { staffAreasFor } from "@/navigation/staff-areas";

/**
 * Where a page of Finance goes back to on a phone: the area's own screen for whoever has it, else More, where a role
 * with only some of its pages found them (a Project Manager's reports, D-342).
 *
 *   const back = useBackTo(useFinanceHome());
 */
export function useFinanceHome(): Href {
  const me = useMe().data;
  const finance = me && staffAreasFor(me).find(({ key }) => key === "finance");
  return finance?.href === "/finance" ? "/finance" : "/account";
}
