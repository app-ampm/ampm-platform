import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { useMenus } from "@ampm/api-client";
import type { MenuListItem, WeddingFunction, WeddingProjectStaffView } from "@ampm/core";
import {
  Button,
  cn,
  focusRingStyles,
  Icon,
  pagePress,
  pressableRowStyles,
  Stack,
  StatusChip,
  Text,
} from "@ampm/ui";

import { Panel } from "@/components/panel";
import { weddingMenuHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { MenuSheet } from "./menu-sheet";
import { menuChip, sizeWords } from "./menus.format";
import { useMenuPermissions } from "./use-menu-permissions";

export interface FunctionMenusPanelProps {
  readonly wedding: WeddingProjectStaffView;
  readonly fn: Pick<WeddingFunction, "id" | "name" | "status">;
}

interface MenuRowProps {
  readonly projectId: string;
  readonly menu: MenuListItem;
}

function MenuRow({ projectId, menu }: MenuRowProps) {
  const link = usePageLink();
  const chip = menuChip(menu, new Date());
  const dishes = sizeWords({ current: menu.current, numbers: null });
  return (
    <View role="listitem">
      <Pressable
        {...pagePress(link(weddingMenuHref(projectId, menu.id)))}
        accessibilityLabel={[menu.title, dishes, chip.label].filter(Boolean).join(", ")}
        className={cn(
          "min-h-14 flex-row items-center gap-3 border-t border-subtle py-2",
          pressableRowStyles,
          focusRingStyles,
        )}
        testID={`function-menu-${menu.id}`}
      >
        <Stack gap={1} align="start" className="min-w-0 flex-1">
          <Text weight="bold">{menu.title}</Text>
          {dishes ? (
            <Text tone="muted" className="text-md">
              {dishes}
            </Text>
          ) : null}
          <StatusChip {...chip} wraps />
        </Stack>
        <Icon name="chevron-right" tone="muted" />
      </Pressable>
    </View>
  );
}

interface AddProps {
  readonly name: string;
  readonly onPress: () => void;
}

const AddButton = ({ name, onPress }: AddProps) => (
  <Button
    variant="secondary"
    size="sm"
    icon="plus"
    onPress={onPress}
    accessibilityLabel={`Add a menu for ${name}`}
    testID="function-menu-add"
  >
    Add
  </Button>
);

/**
 * What is served at one function, on its own page (AC-08.1, D-379): each menu with where it stands, and the way to add
 * one for it. Nothing for whoever has no menus, and for one with none that nobody here may add.
 *
 *   <FunctionMenusPanel wedding={wedding} fn={fn} />
 */
export function FunctionMenusPanel({ wedding, fn }: FunctionMenusPanelProps) {
  const router = useRouter();
  const { canOpen, canAdd } = useMenuPermissions(wedding);
  const [isAdding, setAdding] = useState(false);
  const { data } = useMenus(wedding.id, { enabled: canOpen });
  const mayAdd = canAdd && fn.status !== "cancelled";
  if (!canOpen || !data) return null;
  const menus = data.items.filter((each) => each.function.id === fn.id && each.status !== "closed");
  if (menus.length === 0 && !mayAdd) return null;
  const add = mayAdd ? <AddButton name={fn.name} onPress={() => setAdding(true)} /> : undefined;
  return (
    <Panel title="Menus" trailing={add} testID="function-menus">
      {menus.length > 0 ? (
        <View role="list">
          {menus.map((menu) => (
            <MenuRow key={menu.id} projectId={wedding.id} menu={menu} />
          ))}
        </View>
      ) : (
        <Text tone="muted">Nobody has added what is served at it.</Text>
      )}
      {mayAdd ? (
        <MenuSheet
          wedding={wedding}
          menu={null}
          functionId={fn.id}
          isOpen={isAdding}
          onClose={() => setAdding(false)}
          onAdded={(menuId) => router.push(weddingMenuHref(wedding.id, menuId))}
        />
      ) : null}
    </Panel>
  );
}
