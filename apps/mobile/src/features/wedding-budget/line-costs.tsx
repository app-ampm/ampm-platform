import { useBudgetLineCosts, useStaffAccess } from "@ampm/api-client";
import type { BudgetLineInternalView, WeddingProjectStaffView } from "@ampm/core";
import { Button, InternalPanel, SectionError, Skeleton, Stack, Text } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { costText, percentText, seenWords, SIDE_NAME } from "./budget.format";
import { LineContract } from "./line-contract";
import { LineVendors } from "./line-vendors";
import type { LineRights } from "./use-budget-permissions";

interface LineOf {
  readonly wedding: WeddingProjectStaffView;
  readonly line: BudgetLineInternalView;
}

function Fact({ label, value }: { readonly label: string; readonly value: string }) {
  return (
    <Stack>
      <Text variant="label">{label}</Text>
      <Text>{value}</Text>
    </Stack>
  );
}

/** What it costs AMPM, what that leaves and who is held to it, asked for apart from the line by someone who may know. */
function Costs({ wedding, line }: LineOf) {
  const costs = useBudgetLineCosts(wedding.id, line.id);
  if (costs.isError) {
    return (
      <SectionError title="Our cost" error={costs.error} onRetry={() => void costs.refetch()} />
    );
  }
  if (costs.isPending) return <Skeleton className="h-16 w-full" />;
  const { cost, margin, marginPercent, contract } = costs.data;
  const left =
    margin && marginPercent !== null ? `${percentText(marginPercent)}, ${costText(margin)}` : null;
  return (
    <>
      <Fact label="Our cost" value={cost ? costText(cost) : "Nobody has put one on it yet"} />
      {left ? <Fact label="Margin" value={left} /> : null}
      {contract ? <LineContract wedding={wedding} contract={contract} /> : null}
    </>
  );
}

/** The enquiry whose proposal the line was made from, for someone who reads enquiries. */
function OpenEnquiry({ line: { proposal } }: Pick<LineOf, "line">) {
  const link = usePageLink();
  const canRead = useStaffAccess().holds("consultancy.enquiries.read");
  if (!proposal || !canRead) return null;
  return (
    <Button
      variant="secondary"
      size="sm"
      iconEnd="arrow-right"
      {...link(`/enquiries/${proposal.enquiryId}`)}
      testID="budget-line-enquiry"
    >
      {`Open the proposal, version ${proposal.versionNumber}`}
    </Button>
  );
}

export interface LineInternalProps extends LineOf {
  readonly rights: Pick<LineRights, "readsCost">;
}

/** What only the team reads of a line: its cost, who it is bought from, whether the family sees it, and notes. */
export function LineInternal({ wedding, line, rights }: LineInternalProps) {
  return (
    <InternalPanel testID="budget-line-internal">
      <Stack gap={3.5}>
        {rights.readsCost ? <Costs wedding={wedding} line={line} /> : null}
        <Fact label="Bought from" value={line.side ? SIDE_NAME[line.side] : "Not said yet"} />
        <Fact label="Who sees it" value={seenWords(line)} />
        <Fact label="Notes" value={line.internalNotes ?? "Nothing written yet."} />
        <OpenEnquiry line={line} />
        <LineVendors wedding={wedding} line={line} />
      </Stack>
    </InternalPanel>
  );
}
