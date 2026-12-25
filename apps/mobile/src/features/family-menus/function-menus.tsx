import { Stack } from "@ampm/ui";

import { FamilyMenuCard } from "./family-menu-card";
import { useShownMenus } from "./use-shown-menus";

export interface FunctionMenusProps {
  readonly projectId: string;
  readonly functionId: string;
}

/**
 * What is served at one function, on that function's own page (Portal-Function, App-Function); nothing until the family
 * was shown some, or when it can't be read: the Menus tab says why.
 *
 *   <FunctionMenus projectId={wedding.id} functionId={fn.id} />
 */
export function FunctionMenus({ projectId, functionId }: FunctionMenusProps) {
  const { items = [] } = useShownMenus(projectId);
  const menus = items.filter((menu) => menu.function.id === functionId);
  if (menus.length === 0) return null;
  return (
    <Stack gap={3.5} testID="function-menus">
      {menus.map((menu) => (
        <FamilyMenuCard key={menu.id} projectId={projectId} menu={menu} />
      ))}
    </Stack>
  );
}
