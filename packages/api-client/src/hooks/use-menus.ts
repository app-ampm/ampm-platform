import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  menuDetail,
  menuList,
  recordRemoved,
  type MenuCreateInput,
  type MenuDetail,
  type MenuList,
  type MenuUpdateRequest,
  type RecordRemoved,
} from "@ampm/core";

import { useApiClient } from "../provider";
import {
  menuKey,
  menuPath,
  menusKey,
  menusPath,
  useAfterMenuWrite,
  useReadMenusAgain,
  type MenuOf,
} from "./menu-keys";

/*
 * What is served at a wedding's functions, as the team works on it (TW-35, D-378): which function each menu is for, who
 * cooks, how many come to eat it, and where its versions have it. Every change answers with the whole menu.
 */

export type { MenuOf } from "./menu-keys";

interface ReadOptions {
  readonly enabled?: boolean;
}

/**
 * Every menu of a wedding, those with the family first and those put away last.
 *
 *   const menus = useMenus(wedding.id).data?.items;
 */
export function useMenus(projectId: string, { enabled = true }: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<MenuList>({
    queryKey: menusKey(projectId),
    queryFn: ({ signal }) => api.get(menusPath(projectId), menuList, signal),
    enabled,
  });
}

/** One menu with every version of it, the newest first, and how many come to its function as they answered. */
export function useMenu(of: MenuOf, { enabled = true }: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<MenuDetail>({
    queryKey: menuKey(of),
    queryFn: ({ signal }) => api.get(menuPath(of), menuDetail, signal),
    enabled,
  });
}

/** Begin a menu. The family sees nothing of it until a version is shared. */
export function useCreateMenu(projectId: string) {
  const api = useApiClient();
  return useMutation<MenuDetail, Error, MenuCreateInput>({
    mutationFn: (body) =>
      api.request(menusPath(projectId), { method: "POST", body, schema: menuDetail }),
    ...useAfterMenuWrite(projectId),
  });
}

/** Change what it is called, what it is for, who cooks, or what a plate costs: only the fields sent. */
export function useUpdateMenu(of: MenuOf) {
  const api = useApiClient();
  return useMutation<MenuDetail, Error, MenuUpdateRequest>({
    mutationFn: (body) => api.request(menuPath(of), { method: "PATCH", body, schema: menuDetail }),
    ...useAfterMenuWrite(of.projectId),
  });
}

/** Take off a menu the family was never shown, with its versions. */
export function useDeleteMenu(of: MenuOf) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const readAgain = useReadMenusAgain(of.projectId);
  return useMutation<RecordRemoved, Error, void>({
    mutationFn: () => api.request(menuPath(of), { method: "DELETE", schema: recordRemoved }),
    // What was read of it goes first: it is not there to be read again.
    onSuccess: () => queryClient.removeQueries({ queryKey: menuKey(of) }),
    onSettled: readAgain,
  });
}

/** Put a menu away, which takes back what the family was deciding on, or bring it back. */
export function useMoveMenu(of: MenuOf) {
  const api = useApiClient();
  return useMutation<MenuDetail, Error, "close" | "reopen">({
    mutationFn: (move) =>
      api.request(`${menuPath(of)}/${move}`, { method: "POST", schema: menuDetail }),
    ...useAfterMenuWrite(of.projectId, { asksFamily: true }),
  });
}
