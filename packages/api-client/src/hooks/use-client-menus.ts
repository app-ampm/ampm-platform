import { useQuery } from "@tanstack/react-query";
import {
  clientMenuDetail,
  clientMenuList,
  type ClientMenuDetail,
  type ClientMenuList,
} from "@ampm/core";

import { useApiClient } from "../provider";
import type { MenuOf } from "./menu-keys";
import { CLIENT_WEDDINGS_QUERY_KEY } from "./use-client-weddings";
import { useWeddingOf, type WeddingOf } from "./use-wedding-of";

/*
 * What will be served at a family's wedding, as the family reads it (CP-34, D-380): the versions it was shown and what
 * it said of each. Their answer goes to the approval that comes with a menu (`useDecideApproval`), which reads these
 * again.
 */

/** Everything a family reads of one wedding's menus hangs under this, and this under their weddings. */
export const clientMenusKey = (projectId: string) =>
  [...CLIENT_WEDDINGS_QUERY_KEY, projectId, "menus"] as const;
export const clientMenuKey = ({ projectId, menuId }: MenuOf) =>
  [...clientMenusKey(projectId), menuId] as const;

const menusPath = (projectId: string) => `/projects/weddings/${projectId}/menus`;

/** One read for the list and for a page that looks for its wedding. */
function useMenusQuery() {
  const api = useApiClient();
  return (projectId: string) => ({
    queryKey: clientMenusKey(projectId),
    queryFn: ({ signal }: { readonly signal: AbortSignal }): Promise<ClientMenuList> =>
      api.get(menusPath(projectId), clientMenuList, signal),
  });
}

/**
 * Every menu the family was shown for a wedding, those that wait for them first. Not asked for while AMPM has the
 * guests switched off, when there are none to read.
 *
 *   const menus = useClientMenus(wedding.id).data?.items;
 */
export function useClientMenus(
  projectId: string,
  { enabled = true }: { readonly enabled?: boolean } = {},
) {
  const queryOf = useMenusQuery();
  return useQuery<ClientMenuList>({
    ...queryOf(projectId),
    enabled: enabled && projectId !== "",
  });
}

/**
 * Which of the family's weddings a menu is for: a message about one names the menu alone.
 *
 *   const { projectId } = useWeddingOfMenu(menuId, weddings.map(({ id }) => id));
 */
export const useWeddingOfMenu = (menuId: string, projectIds: readonly string[]): WeddingOf =>
  useWeddingOf(menuId, projectIds, useMenusQuery());

/** One menu with every version they were shown, the newest first, and what they are asked about it. */
export function useClientMenu(of: MenuOf) {
  const api = useApiClient();
  const { projectId, menuId } = of;
  return useQuery<ClientMenuDetail>({
    queryKey: clientMenuKey(of),
    queryFn: ({ signal }) => api.get(`${menusPath(projectId)}/${menuId}`, clientMenuDetail, signal),
    enabled: projectId !== "",
  });
}
