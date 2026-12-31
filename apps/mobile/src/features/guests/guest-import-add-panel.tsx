import type { GuestImportCheck, GuestImportResult } from "@ampm/core";
import { Button, Row, Section, Text, useLayoutAt } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { usePageLink } from "@/navigation/use-page-link";

import { isMatched } from "./guest-import-form";
import { addedDetail, addedTitle, fileWords } from "./guest-import.format";
import { guestsHref, guestsWords, householdsWords, peopleWords, SIDE_WORDS } from "./guests.format";
import { NONE } from "./household-form";
import type { GuestImportForm, OpenImportForm } from "./use-guest-import-form";

export interface ImportAddPanelProps {
  readonly form: OpenImportForm;
  readonly check: GuestImportCheck;
  /** The wedding they are added to. */
  readonly wedding: string | undefined;
}

/** Whose they are, and what is said of them all, as facts to read once more. */
function factsOf({ form, check, wedding }: ImportAddPanelProps) {
  const { draft, opened } = form;
  const { side, tier, functionIds } = draft;
  const asked = opened.file.functions.filter(({ id }) => functionIds.includes(id));
  const unless = (isSaid: boolean) => (isSaid ? "Unless the file says otherwise" : undefined);
  return [
    { key: "wedding", label: "Wedding", title: wedding },
    { key: "file", label: "File", title: fileWords(opened.picked.name, opened.file) },
    {
      key: "side",
      label: "Side",
      title: side ? SIDE_WORDS[side].long : undefined,
      detail: unless(isMatched(draft, "side")),
    },
    {
      key: "tier",
      label: "Group",
      title: tier === NONE ? undefined : tier,
      detail: unless(isMatched(draft, "tier")),
    },
    { key: "asked", label: "Asked to", title: asked.map(({ name }) => name).join(", ") },
    {
      key: "left-out",
      label: "Left out",
      title: check.leftOut === 0 ? undefined : peopleWords(check.leftOut),
    },
  ].flatMap(({ title, ...fact }) => (title ? [{ ...fact, value: title }] : []));
}

/**
 * The last step: what is about to be added, before the one press that does it.
 *
 *   <ImportAddPanel form={form} check={check} wedding="Riya & Kabir" />
 */
export function ImportAddPanel(props: ImportAddPanelProps) {
  const isDesk = useLayoutAt("lg");
  const { guests, households } = props.check;
  if (guests === 0) {
    return (
      <Panel title="There is nobody to add" testID="guest-import-nobody">
        <Text>Everybody in the file is left out. Go back to see why.</Text>
      </Panel>
    );
  }
  return (
    <Section
      title={`${guestsWords(guests)} in ${householdsWords(households)}`}
      testID="guest-import-summary"
    >
      <FactRows items={factsOf(props)} />
      {isDesk ? null : (
        <Text tone="muted" className="text-md">
          Nothing is sent to them. Each one can be changed later on their household’s page.
        </Text>
      )}
    </Section>
  );
}

export interface ImportAddedPanelProps {
  readonly form: GuestImportForm;
  readonly result: GuestImportResult;
  readonly projectId: string;
}

/**
 * What came of it, with the way to the list.
 *
 *   <ImportAddedPanel form={form} result={result} projectId={projectId} />
 */
export function ImportAddedPanel({ form, result, projectId }: ImportAddedPanelProps) {
  const link = usePageLink();
  return (
    <Panel tone="ivory" title={addedTitle(result)} testID="guest-import-added">
      <Text tone="inherit">{addedDetail(result)}</Text>
      <Row gap={6} wrap className="pt-2">
        <Button variant="ink" {...link(guestsHref(projectId))} testID="guest-import-open-list">
          Open the guest list
        </Button>
        <Button variant="link" onPress={form.startAgain} testID="guest-import-again">
          Bring in another file
        </Button>
      </Row>
    </Panel>
  );
}
