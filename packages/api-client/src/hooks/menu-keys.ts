import { useQueryClient } from "@tanstack/react-query";
import type { MenuDetail } from "@ampm/core";

import { APPROVALS_QUERY_KEY } from "./approval-keys";
import { WEDDINGS_PATH, WEDDINGS_QUERY_KEY } from "./wedding-keys";

/* Where a wedding's menus and their versions stand, and what is read again after a change (D-378). */

/** Everything read about one wedding's menus hangs under this. */
export const menusKey = (projectId: string) => [...WEDDINGS_QUERY_KEY, projectId, "menus"] as const;
export const menusPath = (projectId: string): string => `${WEDDINGS_PATH}/${projectId}/menus`;

/** One menu of one wedding. */
export interface MenuOf {
  readonly projectId: string;
  readonly menuId: string;
}

export const menuKey = ({ projectId, menuId }: MenuOf) => [...menusKey(projectId), menuId] as const;
export const menuPath = ({ projectId, menuId }: MenuOf): string =>
  `${menusPath(projectId)}/${menuId}`;

/** One version of a menu. */
export interface MenuVersionOf extends MenuOf {
  readonly versionId: string;
}

export const menuVersionPath = ({ versionId, ...of }: MenuVersionOf): string =>
  `${menuPath(of)}/versions/${versionId}`;

/** After any write, a refused one too: a menu shows on its own page and in the list. */
export function useReadMenusAgain(projectId: string): () => void {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: menusKey(projectId) });
}

/** What a write leaves behind it, whichever it was. */
interface AfterWrite {
  readonly onSuccess: (menu: MenuDetail) => void;
  readonly onSettled: () => void;
}

/**
 * After a write that answers with the whole menu: its page shows it at once, and what else shows it is read
 * again; what the family is asked too, where the write can begin or end their question.
 *
 *   useMutation({ mutationFn, ...useAfterMenuWrite(projectId, { asksFamily: true }) });
 */
export function useAfterMenuWrite(
  projectId: string,
  { asksFamily = false }: { readonly asksFamily?: boolean } = {},
): AfterWrite {
  const queryClient = useQueryClient();
  const readAgain = useReadMenusAgain(projectId);
  return {
    onSuccess: (menu) =>
      void queryClient.setQueryData(menuKey({ projectId, menuId: menu.id }), menu),
    onSettled: () => {
      readAgain();
      if (asksFamily) void queryClient.invalidateQueries({ queryKey: APPROVALS_QUERY_KEY });
    },
  };
}
