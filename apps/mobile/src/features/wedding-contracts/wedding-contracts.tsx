import { useState } from "react";

import { useMe } from "@ampm/api-client";
import type { ContractParty, WeddingProjectStaffView } from "@ampm/core";
import { Button, EmptyState, Skeleton, Stack, Text, useLayoutAt } from "@ampm/ui";

import { NotePanel } from "@/components/note-panel";
import { PageColumns } from "@/components/page-columns";
import { useVendorPricePermissions } from "@/features/vendor-prices/use-vendor-price-permissions";
import { ListSection } from "@/features/weddings/list-section";
import { WeddingHead } from "@/features/weddings/wedding-head";

import { ContractRows } from "./contract-rows";
import { ContractSheet } from "./contract-sheet";
import { ContractTable } from "./contract-table";
import { PARTY_WORDS } from "./contracts.format";
import { QuotesHad } from "./quotes-had";
import { useContractPermissions } from "./use-contract-permissions";
import { useWeddingContracts } from "./use-wedding-contracts";

interface WeddingOf {
  readonly wedding: WeddingProjectStaffView;
}

/** The contracts with one side: a table, and rows on a phone. */
function PartyContracts({ wedding, party }: WeddingOf & { readonly party: ContractParty }) {
  const isWide = useLayoutAt("md");
  const { items, ...query } = useWeddingContracts(wedding)(party);
  const { title, none } = PARTY_WORDS[party];
  const Contracts = isWide ? ContractTable : ContractRows;
  return (
    <ListSection title={title} query={query} testID={`contracts-${party}`}>
      {items.length === 0 ? (
        <Text tone="muted">{none}</Text>
      ) : (
        <Contracts projectId={wedding.id} contracts={items} />
      )}
    </ListSection>
  );
}

/** That none of this page is the family's, in the words of what its reader has on it. */
const OursAlone = ({ readsQuotes }: { readonly readsQuotes: boolean }) => (
  <NotePanel
    icon="lock"
    title="All of this is ours"
    text={
      readsQuotes
        ? "A family never sees a contract or a quote with a vendor."
        : "The family sees none of these contracts here."
    }
    testID="contracts-ours"
  />
);

const NewContract = ({ onPress }: { readonly onPress: () => void }) => (
  <Button icon="plus" onPress={onPress} testID="contract-new">
    New contract
  </Button>
);

function OpenContracts({ wedding }: WeddingOf) {
  const { reads, writes } = useContractPermissions(wedding);
  const { readsQuotes } = useVendorPricePermissions(wedding);
  const [writing, setWriting] = useState<ContractParty | null>(null);
  const [first] = writes;
  return (
    <Stack gap={9} testID="wedding-contracts">
      <WeddingHead
        wedding={wedding}
        section="contracts"
        title={readsQuotes ? "Contracts and quotes" : undefined}
        actions={first ? <NewContract onPress={() => setWriting(first)} /> : undefined}
      />
      <PageColumns
        look="close"
        ratio={2}
        at="xl"
        main={
          <>
            {reads.map((party) => (
              <PartyContracts key={party} wedding={wedding} party={party} />
            ))}
            {readsQuotes ? <QuotesHad wedding={wedding} /> : null}
          </>
        }
        side={<OursAlone readsQuotes={readsQuotes} />}
      />
      {first ? (
        <ContractSheet
          wedding={wedding}
          target={writing}
          sides={{ parties: writes, onChoose: setWriting }}
          onClose={() => setWriting(null)}
        />
      ) : null}
    </Stack>
  );
}

/**
 * A wedding's contracts (AContracts, D-324): the client's, the hotels' and the vendors', each under its own heading for
 * those who may read that kind, with the way to write one; and what the vendors asked for, for who may read that.
 *
 *   <WeddingContracts wedding={wedding} />
 */
export function WeddingContracts({ wedding }: WeddingOf) {
  const { canOpen } = useContractPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (isKnown && canOpen) return <OpenContracts wedding={wedding} />;
  return (
    <>
      <WeddingHead wedding={wedding} section="contracts" />
      {isKnown ? (
        <EmptyState icon="lock" title="Contracts aren’t part of your role" />
      ) : (
        <Skeleton className="h-72 w-full" testID="contracts-loading" />
      )}
    </>
  );
}
