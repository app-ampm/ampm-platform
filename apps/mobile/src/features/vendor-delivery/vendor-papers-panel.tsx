import { useState, type ReactNode } from "react";

import type {
  SupplierContract,
  VendorOptionItem,
  WeddingBill,
  WeddingProjectStaffView,
} from "@ampm/core";
import { Button, InternalPanel, Row, SectionError, Skeleton, Stack, Text } from "@ampm/ui";

import { useWeddingPrices } from "@/features/vendor-prices/use-wedding-prices";
import type { ContractTarget } from "@/features/wedding-contracts/contract-form";
import { ContractRows } from "@/features/wedding-contracts/contract-rows";
import { ContractSheet } from "@/features/wedding-contracts/contract-sheet";
import type { BillTarget } from "@/features/wedding-payments/bill-form";
import { BillRows } from "@/features/wedding-payments/bill-rows";
import { BillSheet } from "@/features/wedding-payments/bill-sheet";

import { useVendorPapers, type PapersOf } from "./use-vendor-papers";
import { askedAndPaid, newBillFrom, newContractWith } from "./vendor-papers";

export interface VendorPapersPanelProps {
  readonly wedding: WeddingProjectStaffView;
  readonly option: VendorOptionItem;
}

interface PapersPartProps {
  readonly title: string;
  /** What stands there before the first. */
  readonly none: string;
  readonly add: string;
  readonly papers: PapersOf<unknown>;
  readonly onAdd: () => void;
  readonly children: ReactNode;
  readonly testID: string;
}

/** The contracts, or the invoices: the ones there are, and a way to write one down. */
function PapersPart({ title, none, add, papers, onAdd, children, testID }: PapersPartProps) {
  const { items, isPending, error, refetch, canAdd } = papers;
  if (error) return <SectionError title={title} error={error} onRetry={() => void refetch()} />;
  return (
    <Stack gap={2} testID={testID}>
      <Text variant="subheading" aria-level={3}>
        {title}
      </Text>
      {isPending ? <Skeleton className="h-16 w-full" /> : null}
      {!isPending && items.length === 0 ? <Text className="text-md">{none}</Text> : children}
      {canAdd && !isPending ? (
        <Row>
          <Button
            variant="secondary"
            size="sm"
            icon="plus"
            onPress={onAdd}
            testID={`${testID}-add`}
          >
            {add}
          </Button>
        </Row>
      ) : null}
    </Stack>
  );
}

type PartOf<Paper> = Pick<VendorPapersPanelProps, "wedding"> & {
  readonly papers: PapersOf<Paper>;
  readonly onAdd: () => void;
};

const Contracts = ({ wedding, papers, onAdd }: PartOf<SupplierContract>) => (
  <PapersPart
    title="Contract"
    none="No contract yet. A signed one settles the budget line it pays for."
    add="Write a contract"
    {...{ papers, onAdd }}
    testID="vendor-contracts"
  >
    <ContractRows projectId={wedding.id} contracts={papers.items} isOfOne />
  </PapersPart>
);

function Bills({ wedding, papers, onAdd }: PartOf<WeddingBill>) {
  const soFar = askedAndPaid(papers.items);
  return (
    <PapersPart
      title="What we pay them"
      none="No invoice from them yet."
      add="Write down an invoice"
      {...{ papers, onAdd }}
      testID="vendor-bills"
    >
      {soFar ? <Text className="text-md">{soFar}</Text> : null}
      <BillRows projectId={wedding.id} bills={papers.items} />
    </PapersPart>
  );
}

/**
 * What AMPM has on paper with a vendor the family chose (TW-63, D-335): its contracts, and what it asked to be paid, in
 * the panel no family sees and only for who may read each. A signed contract is what the budget counts on, and what
 * keeps the vendor on the wedding.
 *
 *   <VendorPapersPanel wedding={wedding} option={option} />
 */
export function VendorPapersPanel({ wedding, option }: VendorPapersPanelProps) {
  const { contracts, bills } = useVendorPapers(wedding, option);
  const figures = useWeddingPrices(wedding).figuresOf(option.id);
  const [contract, setContract] = useState<ContractTarget | null>(null);
  const [bill, setBill] = useState<BillTarget | null>(null);
  const written = contracts?.items ?? [];
  const isEmpty = written.length === 0 && (bills?.items ?? []).length === 0;
  if ((!contracts && !bills) || (option.status === "cancelled" && isEmpty)) return null;
  const writeContract = () => setContract(newContractWith(option, figures, written));
  const writeBill = () => setBill(newBillFrom(option, figures, written));
  return (
    <>
      <InternalPanel
        label="Our papers with them. The family never sees this"
        testID="vendor-papers"
      >
        <Stack gap={5}>
          {contracts ? (
            <Contracts wedding={wedding} papers={contracts} onAdd={writeContract} />
          ) : null}
          {bills ? <Bills wedding={wedding} papers={bills} onAdd={writeBill} /> : null}
        </Stack>
      </InternalPanel>
      {contracts?.canAdd ? (
        <ContractSheet wedding={wedding} target={contract} onClose={() => setContract(null)} />
      ) : null}
      {bills?.canAdd ? (
        <BillSheet wedding={wedding} target={bill} onClose={() => setBill(null)} />
      ) : null}
    </>
  );
}
