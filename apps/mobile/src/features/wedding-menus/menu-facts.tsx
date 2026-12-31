import type { MenuDetail, WeddingProjectStaffView } from "@ampm/core";
import { Button, InternalPanel, Row } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { functionWords, styleName } from "@/features/menus/menu-look";
import { wasShown } from "@/features/shown-versions/version.format";
import { useBudgetPermissions } from "@/features/wedding-budget/use-budget-permissions";
import { weddingBudgetLineHref, weddingFunctionHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import type { MenuAsking } from "./menu-step";
import { plateSum, plateWords } from "./menus.format";
import type { MenuRights } from "./use-menu-permissions";

interface OfMenu {
  readonly wedding: WeddingProjectStaffView;
  readonly menu: MenuDetail;
}

export interface MenuFactsProps extends OfMenu {
  readonly rights: MenuRights;
  readonly onAsk: (asking: MenuAsking) => void;
}

/** Put it away, or delete one the family never saw. */
function PlaceButtons({ menu, rights, onAsk }: Omit<MenuFactsProps, "wedding">) {
  const canDelete = rights.canDelete && !wasShown(menu);
  if (!rights.canPutAway && !canDelete) return null;
  return (
    <Row gap={5} wrap>
      {rights.canPutAway ? (
        <Button variant="link" onPress={() => onAsk("put-away")} testID="menu-put-away">
          Put it away
        </Button>
      ) : null}
      {canDelete ? (
        <Button variant="link" onPress={() => onAsk("delete")} testID="menu-delete">
          Delete it
        </Button>
      ) : null}
    </Row>
  );
}

const cookName = ({ cook }: Pick<MenuDetail, "cook">): string => {
  if (cook.by === "hotel") return "The hotel";
  return cook.vendor?.name ?? "A vendor";
};

/** The way to the function's own page; none for one that is off. */
function SeeFunction({ wedding, menu }: OfMenu) {
  const link = usePageLink();
  const { id, name, isOff } = menu.function;
  if (isOff) return null;
  return (
    <Button
      variant="link"
      {...link(weddingFunctionHref(wedding.id, id))}
      accessibilityLabel={`See it: the function ${name}`}
      testID="menu-function-open"
    >
      See it
    </Button>
  );
}

/**
 * What a menu is for, how it is served and who cooks, with the way to change that.
 *
 *   <MenuFacts {...{ wedding, menu, rights }} onAsk={setAsking} />
 */
export function MenuFacts(props: MenuFactsProps) {
  const { wedding, menu, rights, onAsk } = props;
  const { function: fn, serviceStyle } = menu;
  return (
    <Panel
      title="The details"
      trailing={
        rights.canEdit ? (
          <Button variant="link" onPress={() => onAsk("edit")} testID="menu-edit">
            Edit
          </Button>
        ) : undefined
      }
      testID="menu-facts"
    >
      <FactRows
        items={[
          {
            key: "function",
            label: "What for",
            // Its day stands under the menu's name.
            value: fn.isOff ? functionWords(fn) : fn.name,
            trailing: <SeeFunction {...{ wedding, menu }} />,
          },
          { key: "style", label: "How it’s served", value: styleName(serviceStyle) },
          { key: "cook", label: "Who cooks", value: cookName(menu) },
        ]}
        isNarrow
      />
      <PlaceButtons {...{ menu, rights, onAsk }} />
    </Panel>
  );
}

/**
 * What one plate costs and for all who come, and the line it is paid from: AMPM's own, and nothing at all for whoever
 * reads no budget.
 *
 *   <MenuPrice wedding={wedding} menu={menu} />
 */
export function MenuPrice({ wedding, menu }: OfMenu) {
  const link = usePageLink();
  const { canOpen: readsBudget } = useBudgetPermissions(wedding);
  const { price, numbers } = menu;
  if (!price) return null;
  const sum = plateSum(menu);
  const { line } = price;
  const seeLine =
    line && readsBudget ? (
      <Button
        variant="link"
        {...link(weddingBudgetLineHref(wedding.id, line.id))}
        accessibilityLabel={`See the budget line ${line.title}`}
        testID="menu-line-open"
      >
        See it
      </Button>
    ) : undefined;
  return (
    <InternalPanel testID="menu-price">
      <FactRows
        items={[
          {
            key: "plate",
            label: "A plate",
            value: plateWords(price),
            detail: sum ? `${sum} for the ${numbers?.coming} who come so far` : undefined,
          },
          { key: "line", label: "Paid from", value: line?.title ?? null, trailing: seeLine },
        ]}
        isNarrow
      />
    </InternalPanel>
  );
}
