import { useState } from "react";

import { useStaffAccess } from "@ampm/api-client";
import { formatShortDay, type StaffClientRequestDetail } from "@ampm/core";
import { Button, Row, Stack, StatusChip } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { kindLabel } from "@/features/requests/ask.format";
import { aboutWords } from "@/features/requests/requests.format";
import { weddingHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { CorrectRequestSheet } from "./correct-request-sheet";
import { GiveRequestSheet } from "./give-request-sheet";
import { teamRequestChip } from "./queue.format";
import { RequestCost } from "./request-cost";
import { TakeRequestButton } from "./take-request-button";

export interface RequestStandingProps {
  readonly request: StaffClientRequestDetail;
  /** On the page of its wedding, which need not be named. */
  readonly isOnItsWedding?: boolean | undefined;
}

/** How AMPM came to write it down, for one the family did not send itself. */
function writtenFact({ writtenBy, isFromChat }: StaffClientRequestDetail): readonly FactRow[] {
  if (!writtenBy) return [];
  const detail = isFromChat ? "From their message in the chat" : "From a call, or in person";
  return [{ key: "written", label: "Written by", value: writtenBy.name, detail }];
}

function answeredFact({ respondedBy, respondedAt }: StaffClientRequestDetail): readonly FactRow[] {
  if (!respondedBy || !respondedAt) return [];
  const value = `${respondedBy.name}, ${formatShortDay(respondedAt, new Date())}`;
  return [{ key: "answered", label: "Answered", value }];
}

function useWeddingFact(request: StaffClientRequestDetail): FactRow {
  const link = usePageLink();
  const canOpen = useStaffAccess().holds("projects.wedding_projects.read");
  const { id, name } = request.wedding;
  const open = (
    <Button
      variant="secondary"
      size="sm"
      {...link(weddingHref(id))}
      accessibilityLabel={`Open ${name}`}
      testID="request-open-wedding"
    >
      Open
    </Button>
  );
  // Whoever reads weddings opens this one: they are on it, or they reach it by its hotel and read them all.
  return { key: "wedding", label: "Wedding", value: name, trailing: canOpen ? open : undefined };
}

/** What it is, what it is about, whose, and who has it. */
function Facts({ request, isOnItsWedding = false }: RequestStandingProps) {
  const wedding = useWeddingFact(request);
  const { requestType, takenBy } = request;
  const facts: readonly FactRow[] = [
    { key: "kind", label: "Kind", value: kindLabel(requestType) },
    { key: "about", label: "About", value: aboutWords(request) ?? "Nothing in particular" },
    ...(isOnItsWedding ? [] : [wedding]),
    { key: "with", label: "With", value: takenBy?.name ?? "Nobody yet" },
    ...answeredFact(request),
    ...writtenFact(request),
  ];
  return <FactRows items={facts} testID="request-facts" />;
}

/** Who has it can change, and so can what it is called: for whoever looks after it. */
function Holding({ request }: Pick<RequestStandingProps, "request">) {
  const [open, setOpen] = useState<"give" | "correct" | null>(null);
  const { canTake, canGive, canCorrect } = request.can;
  const isTakenOver = canTake && request.takenBy !== null;
  if (!isTakenOver && !canGive && !canCorrect) return null;
  const close = (): void => setOpen(null);
  return (
    <>
      <Row gap={2.5} wrap>
        {isTakenOver ? <TakeRequestButton request={request} variant="secondary" size="sm" /> : null}
        {canGive ? (
          <Button
            variant="secondary"
            size="sm"
            onPress={() => setOpen("give")}
            testID="request-give"
          >
            Give it to someone
          </Button>
        ) : null}
        {canCorrect ? (
          <Button
            variant="ghost"
            size="sm"
            icon="edit"
            onPress={() => setOpen("correct")}
            testID="request-correct"
          >
            Correct it
          </Button>
        ) : null}
      </Row>
      <GiveRequestSheet request={request} open={open === "give"} onClose={close} />
      <CorrectRequestSheet request={request} open={open === "correct"} onClose={close} />
    </>
  );
}

/**
 * Where a request stands with the team: its chip, what is known of it, and passing it on or putting it right.
 * Give it a paper card.
 *
 *   <Panel title="Where it stands"><RequestStanding request={request} /></Panel>
 */
export function RequestStanding({ request, isOnItsWedding }: RequestStandingProps) {
  return (
    <Stack gap={3.5}>
      <Row>
        <StatusChip {...teamRequestChip(request.status)} testID="request-status" />
      </Row>
      <Facts request={request} isOnItsWedding={isOnItsWedding} />
      <RequestCost request={request} />
      <Holding request={request} />
    </Stack>
  );
}
