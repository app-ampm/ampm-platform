import type { ReactNode } from "react";

import { useStaffAccess } from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";
import { Button } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { OpenGuestsButton } from "@/features/guests/open-guests-button";
import { useHeadcountFact } from "@/features/guests/use-headcount-fact";
import { usePageLink } from "@/navigation/use-page-link";

import { areDatesOpen } from "./dates-open";
import { weddingDays } from "./weddings.format";

interface WeddingProps {
  readonly wedding: WeddingProjectStaffView;
}

function guestFact({ guestEstimate, guestEstimateConfirmed }: WeddingProjectStaffView) {
  if (guestEstimate === null) return { value: null };
  return {
    value: String(guestEstimate),
    detail: guestEstimateConfirmed ? "The client confirmed it" : "An estimate",
  };
}

/** The client's page, for someone who may open every client's. */
function OpenClient({ accountId }: { readonly accountId: string }) {
  const link = usePageLink();
  if (!useStaffAccess().can("crm.accounts.read")) return null;
  return (
    <Button
      variant="link"
      size="sm"
      {...link({ pathname: "/leads/accounts/[accountId]", params: { accountId } })}
      accessibilityLabel="Open the client’s page"
      testID="wedding-client-link"
    >
      Open
    </Button>
  );
}

/** What is known of a wedding, a line each. */
function useFacts(wedding: WeddingProjectStaffView): readonly FactRow[] {
  const headcount = useHeadcountFact(wedding.id);
  return [
    {
      key: "dates",
      label: "Dates",
      value: weddingDays(wedding),
      detail: areDatesOpen(wedding) ? "Not fixed yet" : undefined,
    },
    { key: "place", label: "Place", value: wedding.destination?.name ?? null },
    { key: "hotel", label: "Hotel", value: wedding.primaryHotel?.name ?? null },
    {
      key: "guests",
      label: "Guests",
      ...guestFact(wedding),
      trailing: <OpenGuestsButton projectId={wedding.id} />,
    },
    ...(headcount ? [headcount] : []),
    { key: "lead", label: "Run by", value: wedding.projectLead.name },
    {
      key: "client",
      label: "Client",
      value: wedding.account.name,
      trailing: <OpenClient accountId={wedding.account.id} />,
    },
    { key: "code", label: "Code", value: wedding.code },
  ];
}

export interface WeddingFactsProps extends WeddingProps {
  /** Under the facts: the way to change them. */
  readonly children?: ReactNode;
}

/**
 * A wedding's facts on a panel (AWedPeople): when, where, how many, who runs it and whose it is.
 *
 *   <WeddingFacts wedding={wedding}><ChangeThese wedding={wedding} /></WeddingFacts>
 */
export function WeddingFacts({ wedding, children }: WeddingFactsProps) {
  const facts = useFacts(wedding);
  return (
    <Panel title="The facts" testID="wedding-facts">
      <FactRows isNarrow items={facts} />
      {children}
    </Panel>
  );
}
