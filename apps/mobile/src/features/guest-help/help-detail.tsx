import { useState } from "react";

import { formatShortDay, type GuestHelpItem } from "@ampm/core";
import { Button, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { ContactButtons } from "@/components/contact-buttons";
import { FactRows, type FactRow } from "@/components/fact-rows";
import { householdHref } from "@/features/guests/guests.format";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { usePageLink } from "@/navigation/use-page-link";

import { CloseHelpSheet } from "./close-help-sheet";
import { ANSWER_BY_WORDS, helpChip, isClaim, linkWords, timesWords } from "./guest-help.format";
import { HelpAsk, HelpMessage } from "./help-ask";
import { HelpClaim } from "./help-claim";
import { HelpHolder, type HelpHolderProps } from "./help-holder";

/** How to reach them, by the way they asked for where they did. */
function Reach({ item }: Pick<HelpHolderProps, "item">) {
  const { name, email, answerBy } = item;
  const phone = answerBy === "email" && email ? null : item.phone;
  return (
    <Stack gap={2}>
      <Text weight="bold">{[name, phone ?? email].filter(Boolean).join(", ")}</Text>
      {answerBy ? <Text tone="muted">{ANSWER_BY_WORDS[answerBy]}</Text> : null}
      <Row gap={2.5} wrap>
        <ContactButtons {...{ name, phone, email }} size="sm" testID="help-reach" />
      </Row>
    </Stack>
  );
}

function useHouseholdFact({ projectId, item }: HelpHolderProps): FactRow {
  const link = usePageLink();
  const { household } = item;
  const open = household ? (
    <Button
      variant="secondary"
      size="sm"
      {...link(householdHref(projectId, household.id))}
      accessibilityLabel={`Open ${household.name}`}
      testID="help-open-household"
    >
      Open
    </Button>
  ) : undefined;
  return { key: "household", label: "Household", value: household?.name ?? null, trailing: open };
}

function settledFacts({ note, resolvedAt }: GuestHelpItem): readonly FactRow[] {
  if (!resolvedAt) return [];
  const day = { key: "settled", label: "Settled", value: formatShortDay(resolvedAt, new Date()) };
  return note ? [day, { key: "note", label: "Note", value: note }] : [day];
}

/** Whose household, who has it, where they came from, and how it was settled. */
function Facts(props: HelpHolderProps) {
  const { item } = props;
  const household = useHouseholdFact(props);
  const facts: readonly FactRow[] = [
    ...(item.household ? [household] : []),
    { key: "with", label: "With", value: item.takenBy?.name ?? "Nobody yet" },
    { key: "from", label: "From", value: linkWords(item) },
    ...(item.timesAsked > 1
      ? [{ key: "asked", label: "Asked", value: timesWords(item.timesAsked) }]
      : []),
    ...settledFacts(item),
  ];
  return <FactRows items={facts} testID="help-facts" />;
}

/** The one thing that settles it, then passing it on or closing it. */
function Answer(props: HelpHolderProps) {
  const { item } = props;
  const [isClosing, setIsClosing] = useState(false);
  const isOpen = item.status === "open";
  // A guest matched to the wrong household is put right by closing it.
  const isMatched = item.status === "resolved" && isClaim(item);
  if (!isOpen && !isMatched) return null;
  return (
    <Stack gap={4}>
      {isOpen && isClaim(item) ? <HelpClaim {...props} /> : null}
      {isOpen && !isClaim(item) ? <HelpAsk {...props} /> : null}
      <Row gap={2.5} wrap>
        {isOpen ? <HelpHolder {...props} /> : null}
        <Button variant="ghost" size="sm" onPress={() => setIsClosing(true)} testID="help-close">
          {isMatched ? "It was the wrong household" : isClaim(item) ? "Not our guest" : "Close it"}
        </Button>
      </Row>
      <CloseHelpSheet {...props} open={isClosing} onClose={() => setIsClosing(false)} />
    </Stack>
  );
}

/**
 * One guest who needs help, whole (Admin-GuestHelp): what they wrote, how to reach them, what is known, and what
 * settles it. Give it a paper card that carries its title.
 *
 *   <HelpDetail projectId={projectId} item={item} />
 */
export function HelpDetail(props: HelpHolderProps) {
  const { item } = props;
  const { help } = useGuestPermissions();
  return (
    <Stack gap={4}>
      <Row>
        <StatusChip {...helpChip(item)} testID="help-status" />
      </Row>
      {item.message ? <HelpMessage message={item.message} /> : null}
      <Reach item={item} />
      <Facts {...props} />
      {help.canWrite ? <Answer {...props} /> : null}
    </Stack>
  );
}
