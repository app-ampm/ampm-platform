import { useState } from "react";

import { useMe } from "@ampm/api-client";
import type { ContractParty, WeddingProjectStaffView } from "@ampm/core";
import { EmptyState, Skeleton, Stack, Text } from "@ampm/ui";

import { ListPanel } from "@/features/weddings/list-panel";

import { ContractRows } from "./contract-rows";
import { ContractSheet } from "./contract-sheet";
import { PARTY_WORDS } from "./contracts.format";
import { useContractPermissions } from "./use-contract-permissions";
import { useWeddingContracts } from "./use-wedding-contracts";

interface WeddingOf {
  readonly wedding: WeddingProjectStaffView;
}

function OpenContracts({ wedding }: WeddingOf) {
  const { reads, writes } = useContractPermissions(wedding);
  const contractsWith = useWeddingContracts(wedding);
  const [writing, setWriting] = useState<ContractParty | null>(null);
  return (
    <Stack gap={4.5} testID="wedding-contracts">
      <Stack>
        <Text variant="title" accessibilityRole="header" aria-level={2}>
          Contracts
        </Text>
        <Text tone="muted">
          What’s agreed with the client, and with everyone AMPM buys from. The family sees none of
          it here.
        </Text>
      </Stack>
      {reads.map((party) => {
        const { items, ...query } = contractsWith(party);
        const { title, none } = PARTY_WORDS[party];
        const add = { label: "Write one", onPress: () => setWriting(party) };
        return (
          <ListPanel
            key={party}
            title={title}
            query={query}
            add={writes.includes(party) ? add : undefined}
            testID={`contracts-${party}`}
          >
            {items.length === 0 ? <Text tone="muted">{none}</Text> : null}
            <ContractRows projectId={wedding.id} contracts={items} />
          </ListPanel>
        );
      })}
      {writes.length > 0 ? (
        <ContractSheet wedding={wedding} target={writing} onClose={() => setWriting(null)} />
      ) : null}
    </Stack>
  );
}

/**
 * A wedding's contracts (D-324): the client's, the hotels' and the vendors', each under its own heading for
 * those who may read that kind, with the way to write one.
 *
 *   <WeddingContracts wedding={wedding} />
 */
export function WeddingContracts({ wedding }: WeddingOf) {
  const { canOpen } = useContractPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (!isKnown) return <Skeleton className="h-72 w-full rounded-3xl" testID="contracts-loading" />;
  if (!canOpen) return <EmptyState icon="lock" title="Contracts aren’t part of your role" />;
  return <OpenContracts wedding={wedding} />;
}
