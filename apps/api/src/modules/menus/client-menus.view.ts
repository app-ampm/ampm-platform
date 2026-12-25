import type { ClientApproval, ClientMenuDetail, ClientMenuItem } from "@ampm/core";

import {
  toAsked,
  toShownVersions,
  type ShownVersions,
} from "../shown-versions/shown-version.view.js";
import type { VersionRow } from "../shown-versions/version.types.js";
import { toCourses } from "./menu-dishes.js";
import type { ListedMenuRow, MenuRow } from "./menus.repository.js";
import { functionOf } from "./menus.view.js";

/*
 * A wedding's menus as its family reads them (CP-34, D-380). Only what they were shown goes in: neither a next version,
 * nor what a plate costs, who cooks or how many eat what.
 */

/** A menu as far as they were shown it. */
interface Shown<Row, Version extends VersionRow> extends ShownVersions<Version> {
  readonly menu: Row;
}

/** What they were shown of a menu; null when they were shown none of it. */
export function toShown<Version extends VersionRow, Row extends { readonly versions: Version[] }>(
  menu: Row,
): Shown<Row, Row["versions"][number]> | null {
  const shown = toShownVersions(menu.versions);
  return shown && { menu, ...shown };
}

/** Nothing waits for them about a function that is off, whatever they were asked before. */
function menuFields({ menu, standing, changedAt }: Shown<ListedMenuRow | MenuRow, VersionRow>) {
  const { id, title, serviceStyle } = menu;
  const on = functionOf(menu);
  const isIdle = on.isOff && standing === "waiting";
  return {
    ...{ id, title, serviceStyle, changedAt },
    function: on,
    standing: isIdle ? ("in_progress" as const) : standing,
  };
}

/** One menu as a card; null while the question about it can't be read. */
export function toClientMenuItem(
  shown: Shown<ListedMenuRow, ListedMenuRow["versions"][number]>,
): ClientMenuItem | null {
  const asked = toAsked(shown.current);
  const dishCount = shown.current.row._count.dishes;
  return asked && { ...menuFields(shown), current: { ...asked, dishCount } };
}

/** One menu with every version they were shown and its dishes. */
export function toClientMenu(
  shown: Shown<MenuRow, MenuRow["versions"][number]>,
  beside: { readonly coming: number | null; readonly approval: ClientApproval | null },
): ClientMenuDetail {
  return {
    ...menuFields(shown),
    versions: shown.versions.map(({ row, fields }) => ({ ...fields, courses: toCourses(row) })),
    ...beside,
  };
}
