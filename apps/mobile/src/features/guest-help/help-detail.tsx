import { useState } from "react";

import { useMe } from "@ampm/api-client";
import { capitalised } from "@ampm/core";
import { Button, Row, Stack, Text } from "@ampm/ui";

import { ContactButtons } from "@/components/contact-buttons";
import { FactRows, type FactRow } from "@/components/fact-rows";
import { householdHref } from "@/features/guests/guests.format";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { useMinute } from "@/features/inbox/use-minute";
import { usePageLink } from "@/navigation/use-page-link";

import { CloseHelpSheet } from "./close-help-sheet";
import { helpEnd, isClaim, reachWords, timesWords } from "./guest-help.format";
import { HelpAsk, HelpMessage } from "./help-ask";
import { HelpClaim } from "./help-claim";
import { HelpHolder, type HelpHolderProps } from "./help-holder";

/** How to reach them, by the way they asked for where they did. */
function Reach({ item }: Pick<HelpHolderProps, "item">) {
  const { name, email, answerBy } = item;
  const phone = answerBy === "email" && email ? null : item.phone;
  return (
    <Stack gap={3.5}>
      <Text selectable>{reachWords(item)}</Text>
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
      variant="link"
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

/** Whose household, who has it, how often they asked, and how it was settled. */
function Facts(props: HelpHolderProps) {
  const { item } = props;
  const { help } = useGuestPermissions();
  const readerId = useMe().data?.principal.userId;
  const household = useHouseholdFact(props);
  const { label, under } = helpEnd(item, readerId, useMinute());
  const isOpen = item.status === "open";
  const facts: readonly FactRow[] = [
    ...(item.household ? [household] : []),
    ...(isOpen ? [{ key: "waiting", label: "Waiting", value: under }] : []),
    ...(item.timesAsked > 1
      ? [{ key: "asked", label: "Asked", value: capitalised(timesWords(item.timesAsked)) }]
      : []),
    {
      key: "with",
      label: "With",
      value: item.takenBy?.name ?? "Nobody yet",
      below: isOpen && help.canWrite ? <HelpHolder {...props} /> : undefined,
    },
    ...(isOpen ? [] : [{ key: "settled", label, value: under || null }]),
    ...(item.note ? [{ key: "note", label: "Note", value: item.note }] : []),
  ];
  return <FactRows isNarrow items={facts} testID="help-facts" />;
}

/** The one thing that settles it, or closing it with the reason. */
function Answer(props: HelpHolderProps) {
  const { item } = props;
  const [isClosing, setIsClosing] = useState(false);
  const isOpen = item.status === "open";
  // A guest matched to the wrong household is put right by closing it.
  const isMatched = item.status === "resolved" && isClaim(item);
  if (!isOpen && !isMatched) return null;
  const Settle = isClaim(item) ? HelpClaim : HelpAsk;
  return (
    <Stack gap={2.5}>
      {isOpen ? <Settle {...props} /> : null}
      <Button variant="secondary" fullWidth onPress={() => setIsClosing(true)} testID="help-close">
        {isMatched ? "It was the wrong household" : "Close it, and say why"}
      </Button>
      <CloseHelpSheet {...props} open={isClosing} onClose={() => setIsClosing(false)} />
    </Stack>
  );
}

/**
 * One guest who needs help, whole (AGuestHelp): what they wrote, how to reach them, what is known, and what settles
 * it. Its title is over it, on its panel or its page.
 *
 *   <HelpDetail projectId={projectId} item={item} />
 */
export function HelpDetail(props: HelpHolderProps) {
  const { item } = props;
  const { help } = useGuestPermissions();
  return (
    <Stack gap={5}>
      {item.message ? <HelpMessage message={item.message} /> : null}
      <Reach item={item} />
      <Facts {...props} />
      {help.canWrite ? <Answer {...props} /> : null}
    </Stack>
  );
}
