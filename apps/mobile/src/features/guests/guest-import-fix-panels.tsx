import { useState } from "react";

import {
  GUEST_IMPORT_FIXES_MAX,
  type GuestImportCheck,
  type GuestImportLookalike,
  type GuestImportProblem,
} from "@ampm/core";
import {
  Button,
  Callout,
  Checkbox,
  EmptyState,
  Grid,
  Input,
  LoadMore,
  Stack,
  Text,
} from "@ampm/ui";

import { Panel } from "@/components/panel";

import { problemKey, withAnyway, withFix, type ImportFix } from "./guest-import-form";
import { lookalikeWords } from "./guest-import.format";
import type { OpenImportForm } from "./use-guest-import-form";

/** As many of a long list as are drawn at first, and with each press of "Show more". */
const AT_A_TIME = 20;
/** The most letters a cell is put right with. */
const FIX_LETTERS = 120;

/** The first of a long list, and the button for the rest. */
function useFirst<Item>(items: readonly Item[]) {
  const [count, setCount] = useState(AT_A_TIME);
  const more = (
    <LoadMore
      hasMore={items.length > count}
      loading={false}
      onLoadMore={() => setCount(count + AT_A_TIME)}
      label="Show more"
    />
  );
  return { shown: items.slice(0, count), more };
}

interface ProblemFieldProps {
  readonly problem: GuestImportProblem;
  readonly header: string;
  readonly canFix: boolean;
  readonly onFix: (fix: ImportFix) => void;
}

/** One cell that does not read as what its column is, to write again; it is read once somebody leaves the field. */
function ProblemField({ problem, header, canFix, onFix }: ProblemFieldProps) {
  const { line, column, name, message, isLeftOut } = problem;
  const said = problem.text.length > FIX_LETTERS ? "" : problem.text;
  const [text, setText] = useState(said);
  const commit = (): void => {
    if (text.trim() !== said) onFix({ line, column, text: text.trim() });
  };
  return (
    <Input
      label={`${header} of ${name ?? `line ${line}`}`}
      value={text}
      onChangeText={setText}
      onBlur={commit}
      onSubmitEditing={commit}
      maxLength={FIX_LETTERS}
      disabled={!canFix}
      helpText={isLeftOut ? `${message} Left out until then.` : message}
      testID={`guest-import-problem-${line}-${column}`}
    />
  );
}

interface PartProps {
  readonly form: OpenImportForm;
  readonly check: GuestImportCheck;
}

function Problems({ form, check }: PartProps) {
  const { draft, setDraft, opened } = form;
  const { shown, more } = useFirst(check.problems);
  if (check.problemCount === 0) return null;
  const headers = new Map(opened.file.columns.map(({ index, header }) => [index, header]));
  const hidden = check.problemCount - check.problems.length;
  return (
    <Panel title="These don’t read right" testID="guest-import-problems">
      <Text>
        Write what each should say. Left as it is, the guest is added without it, unless it says
        they are left out.
      </Text>
      {hidden > 0 ? (
        <Callout kind="info" testID="guest-import-many">
          {`There are ${check.problemCount} of these, and the first ${check.problems.length} show here. It is quicker to put them right in the file and choose it again.`}
        </Callout>
      ) : null}
      <Grid columns={{ base: 1, md: 2 }}>
        {shown.map((problem) => (
          <ProblemField
            key={problemKey(problem)}
            problem={problem}
            header={headers.get(problem.column) ?? ""}
            canFix={draft.fixes.length < GUEST_IMPORT_FIXES_MAX}
            onFix={(fix) => setDraft((now) => (now ? withFix(now, fix) : now))}
          />
        ))}
      </Grid>
      {more}
    </Panel>
  );
}

interface LookalikeListProps {
  readonly lookalikes: readonly GuestImportLookalike[];
  readonly addAnyway: readonly number[];
  readonly onAdd: (lines: readonly number[], isAdded: boolean) => void;
}

function LookalikeList({ lookalikes, addAnyway, onAdd }: LookalikeListProps) {
  const { shown, more } = useFirst(lookalikes);
  return (
    <>
      <Stack gap={3}>
        {shown.map((one) => (
          <Checkbox
            key={one.line}
            checked={addAnyway.includes(one.line)}
            onCheckedChange={(isAdded) => onAdd([one.line], isAdded)}
            label={`Add ${one.name}, ${one.household}`}
            description={lookalikeWords(one)}
            testID={`guest-import-lookalike-${one.line}`}
          />
        ))}
      </Stack>
      {more}
    </>
  );
}

function Lookalikes({ form, check }: PartProps) {
  const { draft, setDraft } = form;
  const lines = check.lookalikes.map(({ line }) => line);
  if (lines.length === 0) return null;
  const add = (some: readonly number[], isAdded: boolean): void =>
    setDraft(withAnyway(draft, some, isAdded));
  const areAllAdded = lines.every((line) => draft.addAnyway.includes(line));
  const all = (
    <Button
      size="sm"
      variant="secondary"
      onPress={() => add(lines, !areAllAdded)}
      testID="guest-import-all-lookalikes"
    >
      {areAllAdded ? "Leave them all out" : "Add them all"}
    </Button>
  );
  return (
    <Panel title="These may be here twice" trailing={all} testID="guest-import-lookalikes">
      <Text>
        {areAllAdded
          ? "All of them are added, each as a guest of their own."
          : "They are left out unless you tick them. Nobody is ever merged with another guest."}
      </Text>
      <LookalikeList lookalikes={check.lookalikes} addAnyway={draft.addAnyway} onAdd={add} />
    </Panel>
  );
}

/**
 * The third step: the cells that do not read right, to write again, and whoever looks like a guest AMPM has, to add all
 * the same or leave out (AC-35.2). Each answer is counted at once.
 *
 *   <ImportFixPanels form={form} check={check} />
 */
export function ImportFixPanels({ form, check }: PartProps) {
  if (check.problemCount === 0 && check.lookalikes.length === 0) {
    return (
      <EmptyState
        icon="check-circle"
        title="Nothing left to fix"
        description="Go on to add them."
        testID="guest-import-fixed"
      />
    );
  }
  return (
    <Stack gap={4.5}>
      <Problems form={form} check={check} />
      <Lookalikes form={form} check={check} />
    </Stack>
  );
}
