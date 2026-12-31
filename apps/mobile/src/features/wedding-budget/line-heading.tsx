import type { ReactNode } from "react";

import { useStaffAccess } from "@ampm/api-client";
import {
  formatNearDay,
  type BudgetLineInternalView,
  type WeddingProjectStaffView,
} from "@ampm/core";
import { Button, Callout, Section, Stack } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { teamRequestHref } from "@/features/wedding-requests/queue.format";
import { usePageLink } from "@/navigation/use-page-link";

import { promisedWords, standingWords } from "./budget-line.format";
import {
  WHOLE_WEDDING,
  lineChip,
  priceText,
  seenWords,
  shiftText,
  SIDE_NAME,
} from "./budget.format";
import type { LineAsking } from "./line-sheets";
import { useLineVendors, VendorLink } from "./line-vendors";
import type { LineRights } from "./use-budget-permissions";

export interface LineHeadingProps {
  readonly wedding: WeddingProjectStaffView;
  readonly line: BudgetLineInternalView;
  readonly rights: LineRights;
  readonly onAsk: (asking: LineAsking) => void;
}

type LineActProps = Pick<LineHeadingProps, "line" | "rights" | "onAsk">;

/** What leads the page: asking the family first, until they have agreed an amount. */
const LEADING = [
  { asking: "take_back", may: "canTakeBack", label: "Take the question back" },
  { asking: "edit", may: "canEdit", label: "Edit" },
  { asking: "correct", may: "canCorrect", label: "Correct the amount" },
  { asking: "ask", may: "canAsk", label: "Ask the family" },
] as const;

/** What can be done about the amount, at the top of the page: at most one of them gold. */
export function LineActions({ line, rights, onAsk }: LineActProps) {
  return LEADING.filter(({ may }) => rights[may]).map(({ asking, label }) => (
    <Button
      key={asking}
      variant={asking === "ask" && !line.approved ? "primary" : "secondary"}
      onPress={() => onAsk(asking)}
      testID={`budget-line-${asking.replace("_", "-")}`}
    >
      {label}
    </Button>
  ));
}

/** What we said yes to at the family's own request, until they approve the amount that comes of it (D-327). */
function Promised({ line }: Pick<LineHeadingProps, "line">) {
  const link = usePageLink();
  return line.promised.map(({ requestId, number, amount }) => (
    <Callout
      key={requestId}
      kind="info"
      title={`We said yes to ${shiftText(amount)}`}
      action={{ label: `See request ${number}`, ...link(teamRequestHref(requestId)) }}
      testID="budget-line-promised"
    >
      {promisedWords(line)}
    </Callout>
  ));
}

/** Whether the family reads the line, and the way to change that. */
function SeenLink({ rights, onAsk }: Omit<LineActProps, "line">) {
  const asking = rights.canShow ? "show" : rights.canHide ? "hide" : null;
  if (asking === null) return null;
  return (
    <Button variant="link" size="sm" onPress={() => onAsk(asking)} testID={`budget-line-${asking}`}>
      {asking === "show" ? "Show the family" : "Keep it to the team"}
    </Button>
  );
}

/** The hotel's proposal the line was made from, with the way to its enquiry for someone who reads those. */
function useProposalFact({ proposal }: BudgetLineInternalView): FactRow | null {
  const link = usePageLink();
  const canRead = useStaffAccess().holds("consultancy.enquiries.read");
  if (!proposal) return null;
  const { enquiryId, versionNumber, acceptedAt } = proposal;
  return {
    key: "proposal",
    label: "Proposal",
    value: `Version ${versionNumber}`,
    detail: acceptedAt ? `Accepted ${formatNearDay(acceptedAt, new Date())}` : undefined,
    trailing: canRead ? (
      <Button
        variant="link"
        size="sm"
        {...link(`/enquiries/${enquiryId}`)}
        accessibilityLabel={`Open the proposal, version ${versionNumber}`}
        testID="budget-line-enquiry"
      >
        Open
      </Button>
    ) : undefined,
  };
}

/** The vendors its price is of, each at its price with the way to it for someone who reads them. */
function useVendorFacts({
  wedding,
  line,
}: Pick<LineHeadingProps, "wedding" | "line">): readonly FactRow[] {
  const { vendors, mayOpen } = useLineVendors({ wedding, line });
  return vendors.map((vendor) => ({
    key: vendor.optionId,
    label: "Vendor",
    value: vendor.vendorName,
    // While they choose between several, what each asks is what tells them apart.
    detail: vendors.length > 1 ? priceText(vendor.amount) : undefined,
    trailing: mayOpen ? <VendorLink wedding={wedding} vendor={vendor} /> : undefined,
  }));
}

const fact = (key: string, label: string, value: string, trailing?: ReactNode): FactRow => ({
  key,
  label,
  value,
  trailing,
});

/**
 * One line of the budget under the amount that heads its page (TW-37, ALineTeam): what is planned and approved, where it
 * stands with the family, what it is for and who it is bought from, and whether the family reads it.
 *
 *   <LineHeading wedding={wedding} line={line} rights={rights} onAsk={setAsking} />
 */
export function LineHeading({ wedding, line, rights, onAsk }: LineHeadingProps) {
  const { category, function: at, description, estimate, approved, side, internalNotes } = line;
  const vendors = useVendorFacts({ wedding, line });
  const proposal = useProposalFact(line);
  const standing = { label: "Where it stands", value: lineChip(line).label };
  const items = [
    fact("planned", "Planned", estimate ? priceText(estimate) : "No amount yet"),
    fact("approved", "Approved", approved ? priceText(approved) : "Not yet"),
    { key: "standing", ...standing, detail: standingWords(line, new Date()) },
    fact("about", "What it’s for", `${category.name}. ${at?.name ?? WHOLE_WEDDING}`),
    description ? fact("description", "What it covers", description) : null,
    ...(vendors.length > 0
      ? vendors
      : [fact("side", "Bought from", side ? SIDE_NAME[side] : "Not said yet")]),
    proposal,
    fact("seen", "Who sees it", seenWords(line), <SeenLink rights={rights} onAsk={onAsk} />),
    internalNotes ? fact("notes", "The team’s notes", internalNotes) : null,
  ];
  return (
    <Section title={line.title}>
      <Stack gap={4}>
        <Promised line={line} />
        <FactRows items={items.filter((item) => item !== null)} testID="budget-line-facts" />
        {rights.canRemove ? (
          <Button
            variant="link"
            size="sm"
            onPress={() => onAsk("remove")}
            testID="budget-line-remove"
          >
            Take it off the budget
          </Button>
        ) : null}
      </Stack>
    </Section>
  );
}
