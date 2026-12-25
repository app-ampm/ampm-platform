import { z } from "zod";

import { clientApproval } from "./approvals";
import { isoDateTime, uuid } from "./common";
import { menuCourses, menuServiceStyle } from "./menus";
import { shownStanding, shownVersionFields } from "./shown-versions";

/*
 * What will be served at a wedding, as its family reads it (CP-34, D-380): the versions it was shown, dish by dish, and
 * what it said of each. Never what a plate costs, who cooks, how many eat what, or that a next version is being made. A
 * version AMPM took back, and a menu it put away, are not there.
 */

/** The version a menu stands at, as a card shows it. */
export const clientMenuCurrent = z
  .object({
    ...shownVersionFields,
    /** The last day AMPM asked them to answer by. */
    answerBy: z.iso.date(),
    dishCount: z.number().int().nonnegative(),
  })
  .strict();
export type ClientMenuCurrent = z.infer<typeof clientMenuCurrent>;

/** One version with its dishes. */
export const clientMenuVersion = z.object({ ...shownVersionFields, courses: menuCourses }).strict();
export type ClientMenuVersion = z.infer<typeof clientMenuVersion>;

const menuFields = {
  id: uuid,
  title: z.string(),
  function: z
    .object({
      id: uuid,
      name: z.string(),
      typeKey: z.string(),
      date: z.iso.date(),
      /** It was called off, or taken off the wedding: nothing about its menu waits for them then. */
      isOff: z.boolean(),
    })
    .strict(),
  serviceStyle: menuServiceStyle,
  standing: shownStanding,
  /** When they were last shown something of it, or answered. */
  changedAt: isoDateTime,
};

/** One menu as a card. */
export const clientMenuItem = z.object({ ...menuFields, current: clientMenuCurrent }).strict();
export type ClientMenuItem = z.infer<typeof clientMenuItem>;

/** Every menu they were shown: those that wait for them first, the soonest at the top. */
export const clientMenuList = z.object({ items: z.array(clientMenuItem) }).strict();
export type ClientMenuList = z.infer<typeof clientMenuList>;

/** One menu with every version they were shown, the newest first. */
export const clientMenuDetail = z
  .object({
    ...menuFields,
    versions: z.array(clientMenuVersion).min(1),
    /** How many have said they come to its function; null until AMPM shows the family who comes (D-377). */
    coming: z.number().int().nonnegative().nullable(),
    /** What they are asked about the version it stands at, and what was said. */
    approval: clientApproval.nullable(),
  })
  .strict();
export type ClientMenuDetail = z.infer<typeof clientMenuDetail>;
