import type {
  GuestImportBlankHousehold,
  GuestImportCheck,
  GuestImportColumn,
  GuestImportField,
  GuestImportFile,
  GuestImportPlanInput,
  GuestImportProblem,
  GuestSide,
} from "@ampm/core";

import { NONE } from "./household-form";

/* What the team says of a family's file, and the plan it makes (TW-58, D-360). Pure, no fetching. */

export const LEAVE_OUT = "leave_out";
/** What a column is: one of a guest's own fields, a function by its id, or nothing AMPM takes. */
export type ColumnChoice =
  typeof LEAVE_OUT | Exclude<GuestImportField, "function"> | `function:${string}`;

export type ImportFix = NonNullable<GuestImportPlanInput["fixes"]>[number];

export interface ImportDraft {
  /** By the column's place in the file. */
  readonly choices: Readonly<Record<number, ColumnChoice>>;
  readonly side: GuestSide | null;
  readonly tier: string;
  /** Where whoever has a blank household goes; null until somebody says, which only a file with such rows asks. */
  readonly blankHousehold: GuestImportBlankHousehold | null;
  /** What everybody in the file is asked to. */
  readonly functionIds: readonly string[];
  readonly fixes: readonly ImportFix[];
  readonly addAnyway: readonly number[];
}

function choiceOf({ suggestion }: GuestImportColumn): ColumnChoice {
  if (!suggestion) return LEAVE_OUT;
  const { field, functionId } = suggestion;
  if (field !== "function") return field;
  return functionId ? `function:${functionId}` : LEAVE_OUT;
}

/** A file as it was read, with what is said of everybody in it kept from the sheet or the file before. */
export const draftOfImport = (
  { columns }: Pick<GuestImportFile, "columns">,
  before?: ImportDraft,
): ImportDraft => ({
  choices: Object.fromEntries(columns.map((column) => [column.index, choiceOf(column)])),
  side: before?.side ?? null,
  tier: before?.tier ?? NONE,
  blankHousehold: null,
  functionIds: before?.functionIds ?? [],
  fixes: [],
  addAnyway: [],
});

/** A column said to be something. Another that was the same is left out, and what was put right in either is undone. */
export function withChoice(draft: ImportDraft, index: number, choice: ColumnChoice): ImportDraft {
  const changed = new Set([index]);
  const choices = Object.fromEntries(
    Object.entries(draft.choices).map(([key, was]): [number, ColumnChoice] => {
      const at = Number(key);
      if (at === index) return [at, choice];
      if (choice === LEAVE_OUT || was !== choice) return [at, was];
      changed.add(at);
      return [at, LEAVE_OUT];
    }),
  );
  return { ...draft, choices, fixes: draft.fixes.filter(({ column }) => !changed.has(column)) };
}

/** What a cell should have said, in place of what it says or of an earlier try. */
export const withFix = (draft: ImportDraft, fix: ImportFix): ImportDraft => ({
  ...draft,
  fixes: [
    ...draft.fixes.filter(({ line, column }) => line !== fix.line || column !== fix.column),
    fix,
  ],
});

/** Adds somebody although they look like a guest AMPM has, or leaves them out again. */
export const withAnyway = (
  draft: ImportDraft,
  lines: readonly number[],
  isAdded: boolean,
): ImportDraft => {
  const others = draft.addAnyway.filter((line) => !lines.includes(line));
  return { ...draft, addAnyway: isAdded ? [...others, ...lines] : others };
};

type PlannedColumn = GuestImportPlanInput["columns"][number];

const plannedColumns = ({ choices }: ImportDraft): PlannedColumn[] =>
  Object.entries(choices).flatMap(([key, choice]): PlannedColumn[] => {
    const index = Number(key);
    if (choice === LEAVE_OUT) return [];
    if (!choice.startsWith("function:")) return [{ index, field: choice as GuestImportField }];
    return [{ index, field: "function", functionId: choice.slice("function:".length) }];
  });

/**
 * The plan the server checks and adds by, or null while no column has the guests' names. Until somebody says whose
 * guests they are it counts them as both sides', which changes no number.
 */
export function planOf(draft: ImportDraft): GuestImportPlanInput | null {
  const columns = plannedColumns(draft);
  if (!columns.some(({ field }) => field === "name" || field === "firstName")) return null;
  return {
    columns,
    side: draft.side ?? "both",
    tier: draft.tier === NONE ? null : draft.tier,
    blankHousehold: draft.blankHousehold ?? "own",
    functionIds: [...draft.functionIds],
    fixes: [...draft.fixes],
    addAnyway: [...draft.addAnyway].sort((one, other) => one - other),
  };
}

export const isMatched = ({ choices }: ImportDraft, field: ColumnChoice): boolean =>
  Object.values(choices).includes(field);

/** Whether the file leaves households blank, and nobody has said yet what that means. */
export const asksOfBlanks = (
  { blankHousehold }: ImportDraft,
  { blankHouseholds }: Pick<GuestImportCheck, "blankHouseholds">,
): boolean => blankHouseholds > 0 && blankHousehold === null;

export const hasQuestions = ({ problemCount, lookalikes }: GuestImportCheck): boolean =>
  problemCount > 0 || lookalikes.length > 0;

/** How many wait for the team to say whether they are somebody AMPM has. */
export const heldBack = ({ lookalikes }: GuestImportCheck): number =>
  lookalikes.filter(({ isAdded }) => !isAdded).length;

export const problemKey = ({ line, column, text }: GuestImportProblem): string =>
  `${line}:${column}:${text}`;
