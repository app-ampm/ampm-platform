import { useMe, useWeddingLeads } from "@ampm/api-client";
import type { WeddingProjectCounts } from "@ampm/core";
import { FilterChip, ScrollRow, Select } from "@ampm/ui";

import { ListTools } from "@/components/list-tools";
import type { ListSearch } from "@/components/team-list-header";

import { useWeddingPermissions } from "./use-wedding-permissions";
import {
  ANYONE,
  countWords,
  EVERY_WEDDING,
  ME,
  SHOW_OPTIONS,
  type WeddingsChoice,
  type WeddingsShow,
} from "./weddings-choice";

export interface WeddingsToolsProps {
  readonly counts: WeddingProjectCounts | undefined;
  readonly choice: WeddingsChoice;
  readonly onChoice: (choice: WeddingsChoice) => void;
  readonly search: ListSearch;
}

type ChoiceProps = Omit<WeddingsToolsProps, "search">;

/** The colleagues who run weddings, for whoever may give one to them; the reader is there as "Me". */
function useColleagues(): readonly { readonly value: string; readonly label: string }[] {
  const { canCreate } = useWeddingPermissions();
  const me = useMe().data?.principal.userId;
  const leads = useWeddingLeads({ enabled: canCreate }).data?.items ?? [];
  return leads.filter(({ id }) => id !== me).map(({ id, name }) => ({ value: id, label: name }));
}

/** Whose weddings: only for someone who sees weddings that are not theirs too. */
function RunByPicker({ choice, onChoice }: Omit<ChoiceProps, "counts">) {
  const colleagues = useColleagues();
  return (
    <Select
      look="pill"
      label="Run by"
      value={choice.runBy}
      isOn={choice.runBy !== ANYONE}
      options={[{ value: ANYONE, label: "Everyone" }, { value: ME, label: "Me" }, ...colleagues]}
      onChange={(runBy) => onChoice({ ...choice, runBy })}
      sheetTitle="Who runs them"
      testID="weddings-run-by"
    />
  );
}

/**
 * The row over the weddings at a desk, in the team's new look: the search, which of them to show, and who runs them.
 *
 *   <WeddingsTools counts={counts} choice={choice} onChoice={setChoice} search={search} />
 */
export function WeddingsTools({ counts, choice, onChoice, search }: WeddingsToolsProps) {
  const { reachesAll } = useWeddingPermissions();
  const isWhole = choice.runBy === ANYONE && search.words === "";
  return (
    <ListTools search={search} testID="weddings-tools">
      <Select<WeddingsShow>
        look="pill"
        label="Show"
        value={choice.show}
        isOn={choice.show !== EVERY_WEDDING.show}
        options={SHOW_OPTIONS.map((option) => ({
          ...option,
          description: counts && isWhole ? countWords(counts, option.value) : undefined,
        }))}
        onChange={(show) => onChoice({ ...choice, show })}
        testID="weddings-show"
      />
      {reachesAll ? <RunByPicker choice={choice} onChoice={onChoice} /> : null}
    </ListTools>
  );
}

/** The colleague picked while the window was wider, as a chip that lets go of them. */
function ColleagueChip({ choice, onChoice }: Omit<ChoiceProps, "counts">) {
  const colleague = useColleagues().find(({ value }) => value === choice.runBy);
  if (!colleague) return null;
  return (
    <FilterChip
      kind="filter"
      label={`Run by ${colleague.label}`}
      selected
      onPress={() => onChoice({ ...choice, runBy: ANYONE })}
      testID="weddings-colleague"
    />
  );
}

/**
 * The same on a phone as chips, one press each, with how many every one holds.
 *
 *   <WeddingsChips counts={counts} choice={choice} onChoice={setChoice} />
 */
export function WeddingsChips({ counts, choice, onChoice }: ChoiceProps) {
  const { reachesAll } = useWeddingPermissions();
  const isMine = choice.runBy === ME;
  const chips = SHOW_OPTIONS.map(({ value, label }) => (
    <FilterChip
      key={value}
      label={label}
      count={counts?.[value]}
      selected={choice.show === value && !isMine}
      onPress={() => onChoice({ show: value, runBy: isMine ? ANYONE : choice.runBy })}
      testID={`weddings-view-${value}`}
    />
  ));
  if (reachesAll) {
    chips.splice(
      1,
      0,
      <FilterChip
        key="mine"
        label="Mine"
        count={counts?.mine}
        selected={isMine}
        onPress={() => onChoice({ show: "comingUp", runBy: ME })}
        testID="weddings-view-mine"
      />,
    );
  }
  return (
    <ScrollRow
      bleeds
      contentClassName="gap-2"
      accessibilityLabel="Which weddings"
      testID="weddings-views"
    >
      <ColleagueChip choice={choice} onChoice={onChoice} />
      {chips}
    </ScrollRow>
  );
}
