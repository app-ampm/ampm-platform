import { useMe, useWeddingLeads } from "@ampm/api-client";
import type { WeddingProjectCounts } from "@ampm/core";
import { FilterChip, Select, useLayoutAt } from "@ampm/ui";

import { ListTools } from "@/components/list-tools";
import type { ListSearch } from "@/components/team-list-header";

import { useWeddingPermissions } from "./use-wedding-permissions";
import { ANYONE, ME, SHOW_OPTIONS, type WeddingsChoice } from "./weddings-choice";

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
      isOn={choice.runBy !== ANYONE && choice.runBy !== ME}
      options={[{ value: ANYONE, label: "Everyone" }, { value: ME, label: "Me" }, ...colleagues]}
      onChange={(runBy) => onChoice({ ...choice, runBy })}
      sheetTitle="Who runs them"
      testID="weddings-run-by"
    />
  );
}

/** Which weddings, one press each, with how many every one holds. */
function ShowChips({ counts, choice, onChoice }: ChoiceProps) {
  const { reachesAll } = useWeddingPermissions();
  const isMine = choice.runBy === ME;
  const [first, ...others] = SHOW_OPTIONS.map(({ value, label }) => (
    <FilterChip
      key={value}
      label={label}
      count={counts?.[value]}
      selected={choice.show === value && !isMine}
      onPress={() => onChoice({ show: value, runBy: isMine ? ANYONE : choice.runBy })}
      testID={`weddings-view-${value}`}
    />
  ));
  return (
    <>
      {first}
      {reachesAll ? (
        <FilterChip
          label="Mine"
          count={counts?.mine}
          selected={isMine}
          onPress={() => onChoice({ show: "comingUp", runBy: ME })}
          testID="weddings-view-mine"
        />
      ) : null}
      {others}
    </>
  );
}

/**
 * What stands over the weddings (AWedList): the search, which of them to show and who runs them. On a phone the search
 * is in the page's heading, and the rest is one line that rolls.
 *
 *   <WeddingsTools counts={counts} choice={choice} onChoice={setChoice} search={search} />
 */
export function WeddingsTools({ counts, choice, onChoice, search }: WeddingsToolsProps) {
  const isWide = useLayoutAt("md");
  const { reachesAll } = useWeddingPermissions();
  return (
    <ListTools search={isWide ? search : undefined} isRolling={!isWide} testID="weddings-tools">
      <ShowChips counts={counts} choice={choice} onChoice={onChoice} />
      {reachesAll ? <RunByPicker choice={choice} onChoice={onChoice} /> : null}
    </ListTools>
  );
}
