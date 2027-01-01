import { useEffect, useState } from "react";
import { View } from "react-native";

import { useAddBudgetProposal, useBudgetCategories } from "@ampm/api-client";
import { clientAmount, formatNearDay, type BudgetProposal } from "@ampm/core";
import { Button, MoneyText, Row, Select, Sheet, Stack, Text } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { choicesOf } from "./budget-line-form";

/** What a hotel's price is sorted under unless someone chooses another. */
const USUAL_CATEGORY = "venue_and_rooms";

export interface FromProposalSheetProps {
  readonly projectId: string;
  /** The proposals the family accepted that the budget does not have. */
  readonly proposals: readonly BudgetProposal[];
  readonly open: boolean;
  readonly onClose: () => void;
}

/** "Version 3, accepted 9 November". */
function acceptedLine({ versionNumber, acceptedAt }: BudgetProposal): string {
  const when = acceptedAt ? `, accepted ${formatNearDay(acceptedAt, new Date())}` : "";
  return `Version ${versionNumber}${when}`;
}

/** The category it goes under: the usual one until another is chosen, and again each time the sheet opens. */
function useCategory(open: boolean) {
  const categories = useBudgetCategories({ enabled: open }).data?.items ?? [];
  const active = categories.filter(({ isActive }) => isActive);
  const [chosen, setChosen] = useState<string | null>(null);
  useEffect(() => {
    if (open) setChosen(null);
  }, [open]);
  const usual = active.find(({ key }) => key === USUAL_CATEGORY) ?? active[0];
  return {
    categoryId: chosen ?? usual?.id ?? null,
    choose: setChosen,
    options: choicesOf(active, null),
  };
}

interface ProposalRowProps {
  readonly proposal: BudgetProposal;
  readonly isReady: boolean;
  readonly isSending: boolean;
  readonly onPut: () => void;
}

/** One accepted proposal: the hotel, the version, the price, and the way to put it on the budget. */
function ProposalRow({ proposal, isReady, isSending, onPut }: ProposalRowProps) {
  const { id, hotel, amount } = proposal;
  return (
    <View className="gap-3 border-t border-subtle pt-4">
      <Row gap={3} justify="between" align="start" wrap>
        <View className="min-w-0 flex-1">
          <Text weight="extrabold">{hotel.name}</Text>
          <Text tone="muted" className="text-md">
            {acceptedLine(proposal)}
          </Text>
        </View>
        <MoneyText amount={clientAmount(amount.minor)} variant="body" weight="bold" />
      </Row>
      <Button
        variant="secondary"
        fullWidth
        disabled={!isReady}
        loading={isSending}
        onPress={onPut}
        accessibilityLabel={`Put ${hotel.name} on the budget`}
        testID={`budget-proposal-${id}`}
      >
        Put it on the budget
      </Button>
    </View>
  );
}

/**
 * Puts a hotel's proposal the family accepted on the budget (TW-36, D-323): one line at the price they said yes
 * to, approved already, with what the hotel charges AMPM as its cost.
 *
 *   <FromProposalSheet projectId={wedding.id} proposals={items} open={isOpen} onClose={close} />
 */
export function FromProposalSheet({ projectId, proposals, open, onClose }: FromProposalSheetProps) {
  const { categoryId, choose, options } = useCategory(open);
  const add = useAddBudgetProposal(projectId);
  // With more of them still to put on it, the sheet stays for the next.
  const isLast = proposals.length === 1;
  const change = useSheetChange(() => (isLast ? onClose() : undefined));
  const put = ({ id: proposalId, hotel }: BudgetProposal): void => {
    if (add.isPending || categoryId === null) return;
    const said = { title: `${hotel.name} is in the budget`, tone: "success" } as const;
    change(add, { proposalId, categoryId }, () => said);
  };
  return (
    <Sheet open={open} onClose={onClose} title="From a hotel’s proposal" testID="budget-proposals">
      <Stack gap={4}>
        <Text>
          The family has accepted this price, so the line is approved at it and they aren’t asked
          again. What the hotel charges us comes with it, for the team alone.
        </Text>
        <Select
          label="Category"
          value={categoryId}
          options={options}
          onChange={choose}
          testID="budget-proposal-category"
        />
        {proposals.map((proposal) => (
          <ProposalRow
            key={proposal.id}
            proposal={proposal}
            isReady={categoryId !== null}
            isSending={add.isPending && add.variables.proposalId === proposal.id}
            onPut={() => put(proposal)}
          />
        ))}
      </Stack>
    </Sheet>
  );
}
