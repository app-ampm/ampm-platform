import {
  moneyFromRupees,
  rupeesFromMinor,
  type BudgetLineInternalView,
  type ErrorDetail,
  type MenuCook,
  type MenuCreateInput,
  type MenuDetail,
  type MenuServiceStyle,
  type MenuUpdateRequest,
  type VendorOptionItem,
} from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { styleName } from "@/features/menus/menu-look";
import { choicesOf, NONE, rupeesFault } from "@/features/wedding-budget/budget-line-form";
import { isGone } from "@/features/wedding-vendors/vendor-options.format";

/* What the form for a menu holds and sends (TW-35, D-379). A plate's price is typed in rupees. No fetching. */

export interface MenuDraft {
  readonly title: string;
  /** Empty until one is chosen. */
  readonly functionId: string;
  readonly serviceStyle: MenuServiceStyle;
  /** A vendor of the wedding, or `NONE` while the hotel cooks. */
  readonly catererId: string;
  readonly plate: string;
  /** A line of the budget, or `NONE`. */
  readonly lineId: string;
}

/** What the sheet opens on: the menu, or the function a new one is for where that is known. */
export interface MenuSource {
  readonly menu: MenuDetail | null;
  readonly functionId: string | null;
}

const vendorOf = (cook: MenuCook | undefined) => (cook?.by === "vendor" ? cook.vendor : null);

export const draftFromMenu = ({ menu, functionId }: MenuSource): MenuDraft => ({
  title: menu?.title ?? "",
  functionId: menu?.function.id ?? functionId ?? "",
  serviceStyle: menu?.serviceStyle ?? "buffet",
  catererId: vendorOf(menu?.cook)?.id ?? NONE,
  plate: menu?.price?.plate ? rupeesFromMinor(menu.price.plate.minor) : "",
  lineId: menu?.price?.line?.id ?? NONE,
});

const STYLES: readonly MenuServiceStyle[] = ["buffet", "plated", "live_counters", "mixed"];
export const STYLE_OPTIONS: readonly SelectOption<MenuServiceStyle>[] = STYLES.map((value) => ({
  value,
  label: styleName(value),
}));

/** The fields that can be wrong, in the order the sheet shows them, with their labels. */
export const MENU_FIELD_LABELS = {
  title: "Name",
  functionId: "Function",
  catererId: "Who cooks",
  platePrice: "A plate costs",
  budgetLineId: "Paid from",
} as const;
export type MenuField = keyof typeof MENU_FIELD_LABELS;
export const MENU_FIELD_ORDER = Object.keys(MENU_FIELD_LABELS) as readonly MenuField[];
export type MenuErrors = Readonly<Partial<Record<MenuField, string | undefined>>>;

export const checkMenu = ({
  title,
  functionId,
  plate,
}: MenuDraft): Record<MenuField, string | undefined> => ({
  title: textOrNull(withoutNul(title)) === null ? "Give it a name" : undefined,
  functionId: functionId === "" ? "Choose the function it is for" : undefined,
  catererId: undefined,
  platePrice: rupeesFault(plate, "price of a plate"),
  budgetLineId: undefined,
});

/** What the reader may set on it: each part of a menu that is a right of its own. */
export interface MenuParts {
  readonly caterer: boolean;
  readonly price: boolean;
  readonly line: boolean;
}

/** What a new menu sends, once the draft has passed its checks: only the parts its writer may set. */
export const menuBody = (draft: MenuDraft, parts: MenuParts): MenuCreateInput => ({
  title: withoutNul(draft.title).trim(),
  functionId: draft.functionId,
  serviceStyle: draft.serviceStyle,
  ...(parts.caterer ? { catererId: draft.catererId === NONE ? null : draft.catererId } : {}),
  ...(parts.price ? { platePrice: moneyFromRupees(draft.plate) } : {}),
  ...(parts.line ? { budgetLineId: draft.lineId === NONE ? null : draft.lineId } : {}),
});

/** What an edit sends: only what changed since the sheet opened. */
export const menuChanges = (
  draft: MenuDraft,
  menu: MenuDetail,
  parts: MenuParts,
): MenuUpdateRequest =>
  changedEntries(
    menuBody(draft, parts),
    menuBody(draftFromMenu({ menu, functionId: null }), parts),
  );

/** Who can cook: the hotel, or a vendor still on the wedding, the menu's own even when it left since. */
export const cookChoices = (
  vendors: readonly Pick<VendorOptionItem, "id" | "vendor" | "status" | "category">[],
  own: MenuCook | undefined,
): readonly SelectOption<string>[] => [
  { value: NONE, label: "The hotel" },
  ...choicesOf(
    vendors
      .filter((each) => !isGone(each))
      .map(({ id, vendor, category }) => ({ id, name: `${vendor.name}, ${category.name}` })),
    vendorOf(own),
  ),
];

/** The lines a plate can be paid from, the menu's own even when it is no longer among them. */
export const lineChoices = (
  lines: readonly Pick<BudgetLineInternalView, "id" | "title">[],
  own: { readonly id: string; readonly title: string } | null | undefined,
): readonly SelectOption<string>[] => [
  { value: NONE, label: "No line yet" },
  ...choicesOf(
    lines.map(({ id, title }) => ({ id, name: title })),
    own && { id: own.id, name: own.title },
  ),
];

const isField = (path: string | undefined): path is MenuField =>
  path !== undefined && path in MENU_FIELD_LABELS;

/** The server's word on what it was sent, under the field it is about: a vendor may have left since. */
export const refusalsOf = (details: readonly ErrorDetail[]): MenuErrors =>
  Object.fromEntries(
    details.flatMap(({ path, message }) => (isField(path) ? [[path, message]] : [])),
  );
