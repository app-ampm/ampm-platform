import { useState } from "react";

import { useStaffAccess } from "@ampm/api-client";
import { formatNearDay, type StaffClientRequestDetail } from "@ampm/core";
import { Button } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { kindLabel } from "@/features/requests/ask.format";
import { aboutWords } from "@/features/requests/requests.format";
import { weddingHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { CorrectRequestSheet } from "./correct-request-sheet";
import { canAnswer } from "./request-answer";
import { HolderActions } from "./request-holder";

export interface RequestFactsProps {
  readonly request: StaffClientRequestDetail;
  /** On the page of its wedding, which need not be named. */
  readonly isOnItsWedding?: boolean | undefined;
  /** Beside the list, where the panel is too narrow for a label and its fact on one line. */
  readonly isStacked?: boolean | undefined;
}

/** How AMPM came to write it down, for one the family did not send itself. */
function writtenFact({ writtenBy, isFromChat }: StaffClientRequestDetail): readonly FactRow[] {
  if (!writtenBy) return [];
  const detail = isFromChat ? "From their message in the chat" : "From a call, or in person";
  return [{ key: "written", label: "Written by", value: writtenBy.name, detail }];
}

function answeredFact({ respondedBy, respondedAt }: StaffClientRequestDetail): readonly FactRow[] {
  if (!respondedBy || !respondedAt) return [];
  const value = `${respondedBy.name}, ${formatNearDay(respondedAt, new Date())}`;
  return [{ key: "answered", label: "Answered", value }];
}

/** Who has it, for whoever has no answer to write: with one, it is a field of it. */
function holderFact(request: StaffClientRequestDetail): readonly FactRow[] {
  if (canAnswer(request) && request.can.canGive) return [];
  return [
    {
      key: "with",
      label: "Who has it",
      value: request.takenBy?.name ?? "Nobody yet",
      trailing: <HolderActions request={request} />,
    },
  ];
}

function useWeddingFact(request: StaffClientRequestDetail): FactRow {
  const link = usePageLink();
  const canOpen = useStaffAccess().holds("projects.wedding_projects.read");
  const { id, name } = request.wedding;
  const open = (
    <Button
      variant="link"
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

/** Puts right what it is called, its kind and what it is about, for whoever looks after it. */
function Correct({ request }: Pick<RequestFactsProps, "request">) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button
        variant="link"
        size="sm"
        onPress={() => setIsOpen(true)}
        accessibilityLabel="Correct what it is"
        testID="request-correct"
      >
        Correct it
      </Button>
      <CorrectRequestSheet request={request} open={isOpen} onClose={() => setIsOpen(false)} />
    </>
  );
}

/**
 * What a request is and what it is about, whose, who has it and who answered, beside the talk about it.
 *
 *   <RequestFacts request={request} isOnItsWedding isStacked />
 */
export function RequestFacts({ request, isOnItsWedding, isStacked }: RequestFactsProps) {
  const wedding = useWeddingFact(request);
  const facts: readonly FactRow[] = [
    { key: "kind", label: "Kind", value: kindLabel(request.requestType) },
    { key: "about", label: "About", value: aboutWords(request) ?? "Nothing in particular" },
    ...(isOnItsWedding ? [] : [wedding]),
    ...holderFact(request),
    ...answeredFact(request),
    ...writtenFact(request),
  ];
  return (
    <Panel title="What it is" testID="request-standing">
      <FactRows items={facts} isNarrow isStacked={isStacked} testID="request-facts" />
      {request.can.canCorrect ? <Correct request={request} /> : null}
    </Panel>
  );
}
