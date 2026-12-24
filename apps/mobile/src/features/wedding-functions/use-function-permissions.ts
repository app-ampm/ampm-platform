import type { WeddingFunction, WeddingProjectStaffView } from "@ampm/core";
import { can, type FieldGroup } from "@ampm/policy";

import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";

import { openFunctionMoves, type FunctionVerb } from "./function-moves";

const FUNCTIONS = "functions.functions";
const LINES = "functions.programme_items";

/** What the person may change of one function; nothing of one that is cancelled. */
export interface FunctionRights {
  readonly canEdit: boolean;
  /** Its theme and dress code alone, for one who may not edit the rest (Creative). */
  readonly canEditLook: boolean;
  /** Its logistics notes alone (Hospitality). */
  readonly canEditLogistics: boolean;
  readonly canAddLines: boolean;
  readonly canEditLines: boolean;
  readonly canRemoveLines: boolean;
  /** Confirm it, cancel it, or take it off again while it is planned. */
  readonly moves: readonly FunctionVerb[];
}

export interface FunctionPermissions {
  /** Whether the wedding has a Functions tab for them. */
  readonly canOpen: boolean;
  readonly canAdd: boolean;
  readonly canReadProgramme: boolean;
  /** Show the family a line of a programme; one who may only write it keeps it with the team. */
  readonly canShare: boolean;
  readonly rightsOn: (fn: Pick<WeddingFunction, "status">) => FunctionRights;
}

/**
 * What the person may do with a wedding's functions (permission-matrix §5.6, §7). Creative's right to edit is
 * the theme and dress code and Hospitality's the logistics notes, so each is asked by its fields. Nothing
 * changes on a finished wedding. The server decides.
 *
 *   const { canAdd, rightsOn } = useFunctionPermissions(wedding);
 *   const { canEdit, moves } = rightsOn(fn);
 */
export function useFunctionPermissions(wedding: WeddingProjectStaffView): FunctionPermissions {
  const principal = useWeddingPrincipal()(wedding);
  const projectId = wedding.id;
  const may = (key: string, fields?: readonly FieldGroup[]): boolean =>
    principal !== null && can(principal, key, { projectId, fields });
  const isOpen = wedding.status !== "closed";
  const rightsOn = ({ status }: Pick<WeddingFunction, "status">): FunctionRights => {
    const stands = isOpen && status !== "cancelled";
    const canEdit = stands && may(`${FUNCTIONS}.update`);
    return {
      canEdit,
      canEditLook: stands && !canEdit && may(`${FUNCTIONS}.update`, ["theme", "dress_code"]),
      canEditLogistics: stands && !canEdit && may(`${FUNCTIONS}.update`, ["logistics_notes"]),
      canAddLines: stands && may(`${LINES}.create`),
      canEditLines: stands && may(`${LINES}.update`),
      canRemoveLines: stands && may(`${LINES}.delete`),
      moves: stands
        ? openFunctionMoves(principal, { projectId, status, canRemove: may(`${FUNCTIONS}.delete`) })
        : [],
    };
  };
  return {
    canOpen: may(`${FUNCTIONS}.read`),
    canAdd: isOpen && may(`${FUNCTIONS}.create`),
    canReadProgramme: may(`${LINES}.read`),
    canShare: may(`${LINES}.share`),
    rightsOn,
  };
}
