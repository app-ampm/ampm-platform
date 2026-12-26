import type { MenuDetail, WeddingProjectStaffView } from "@ampm/core";
import { Button, Row } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { functionWords, styleName } from "@/features/menus/menu-look";
import { wasShown } from "@/features/shown-versions/version.format";
import { useBudgetPermissions } from "@/features/wedding-budget/use-budget-permissions";
import { weddingBudgetLineHref, weddingFunctionHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import type { MenuButtonsProps } from "./menu-buttons";
import { plateSum, plateWords } from "./menus.format";

type PlaceProps = Pick<MenuButtonsProps, "menu" | "rights" | "onAsk">;

/** Put it away, or delete one the family never saw. */
function PlaceButtons({ menu, rights, onAsk }: PlaceProps) {
  const canDelete = rights.canDelete && !wasShown(menu);
  if (!rights.canPutAway && !canDelete) return null;
  return (
    <Row gap={2} wrap>
      {rights.canPutAway ? (
        <Button
          variant="secondary"
          size="sm"
          onPress={() => onAsk("put-away")}
          testID="menu-put-away"
        >
          Put it away
        </Button>
      ) : null}
      {canDelete ? (
        <Button variant="ghost" size="sm" onPress={() => onAsk("delete")} testID="menu-delete">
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

export interface MenuFactsProps extends PlaceProps {
  readonly wedding: WeddingProjectStaffView;
}

/** What one plate costs and for all who come, and the line it is paid from; nothing for whoever reads no budget. */
function usePriceFacts({ wedding, menu }: MenuFactsProps): readonly FactRow[] {
  const link = usePageLink();
  const { canOpen: readsBudget } = useBudgetPermissions(wedding);
  const { price, numbers } = menu;
  if (!price) return [];
  const sum = plateSum(menu);
  const { line } = price;
  const seeLine =
    line && readsBudget ? (
      <Button
        variant="link"
        size="sm"
        {...link(weddingBudgetLineHref(wedding.id, line.id))}
        accessibilityLabel={`See the budget line ${line.title}`}
        testID="menu-line-open"
      >
        See it
      </Button>
    ) : undefined;
  return [
    {
      key: "plate",
      label: "A plate",
      value: plateWords(price),
      detail: sum ? `${sum} for the ${numbers?.coming} who come so far` : undefined,
    },
    { key: "line", label: "Paid from", value: line?.title ?? null, trailing: seeLine },
  ];
}

const EditButton = ({ onPress }: { readonly onPress: () => void }) => (
  <Button variant="secondary" size="sm" icon="edit" onPress={onPress} testID="menu-edit">
    Edit
  </Button>
);

/** What a menu is for, how it is served and who cooks, and what it costs, with the way to change that. */
export function MenuFacts(props: MenuFactsProps) {
  const { wedding, menu, rights, onAsk } = props;
  const link = usePageLink();
  const prices = usePriceFacts(props);
  const seeFunction = (
    <Button
      variant="link"
      size="sm"
      {...link(weddingFunctionHref(wedding.id, menu.function.id))}
      accessibilityLabel={`See it: the function ${menu.function.name}`}
      testID="menu-function-open"
    >
      See it
    </Button>
  );
  return (
    <Panel
      title="The details"
      trailing={rights.canEdit ? <EditButton onPress={() => onAsk("edit")} /> : undefined}
      testID="menu-facts"
    >
      <FactRows
        items={[
          {
            key: "function",
            label: "What for",
            value: functionWords(menu.function),
            trailing: menu.function.isOff ? undefined : seeFunction,
          },
          { key: "style", label: "How it’s served", value: styleName(menu.serviceStyle) },
          { key: "cook", label: "Who cooks", value: cookName(menu) },
          ...prices,
        ]}
      />
      <PlaceButtons {...{ menu, rights, onAsk }} />
    </Panel>
  );
}
