import { useState, type ReactNode } from "react";

import { useMe } from "@ampm/api-client";
import type { WeddingContract, WeddingProjectStaffView } from "@ampm/core";
import { Columns, EmptyState, QueryErrorState, Stack, useLayoutAt } from "@ampm/ui";

import { PartLoading, WeddingPartScreen } from "@/features/weddings/wedding-part-screen";
import { weddingContractsHref } from "@/features/weddings/weddings.format";
import { useGoToSignIn } from "@/navigation/sign-in";

import { ContractCovers } from "./contract-covers";
import { ContractFile } from "./contract-file";
import { ContractHeading, type ContractAsking } from "./contract-heading";
import { ContractInternal } from "./contract-internal";
import { ContractMoveSheet } from "./contract-move-sheet";
import { ContractSheet } from "./contract-sheet";
import { CONTRACT_NOT_FOUND, isWithSupplier } from "./contracts.format";
import { useContractPermissions } from "./use-contract-permissions";
import { useWeddingContract } from "./use-wedding-contracts";

const SIGN_IN = "Sign in to view this contract";

interface ContractPageProps {
  readonly wedding: WeddingProjectStaffView;
  readonly contract: WeddingContract;
}

interface ContractPartsProps extends ContractPageProps {
  readonly onAsk: (asking: ContractAsking) => void;
}

/** The contract, its paper and what it pays for; what only the team notes stands beside them on a computer. */
function ContractParts({ wedding, contract, onAsk }: ContractPartsProps) {
  const isWide = useLayoutAt("lg");
  const rights = useContractPermissions(wedding).rightsOn(contract);
  const main = (
    <Stack gap={4.5}>
      <ContractHeading contract={contract} rights={rights} onAsk={onAsk} />
      <ContractFile projectId={wedding.id} contract={contract} canAttach={rights.canAttach} />
      {isWithSupplier(contract) ? (
        <ContractCovers wedding={wedding} contract={contract} canEdit={rights.canEdit} />
      ) : null}
    </Stack>
  );
  const internal = <ContractInternal contract={contract} />;
  if (isWide) {
    return (
      <Columns ratios={[2, 1]} gap={4.5} align="start">
        {main}
        {internal}
      </Columns>
    );
  }
  return (
    <Stack gap={4.5}>
      {main}
      {internal}
    </Stack>
  );
}

/** The page's parts, and what its buttons open over them, one at a time. */
function LoadedContract({ wedding, contract }: ContractPageProps) {
  const [asking, setAsking] = useState<ContractAsking | null>(null);
  const { canEdit } = useContractPermissions(wedding).rightsOn(contract);
  const close = (): void => setAsking(null);
  return (
    <>
      <ContractParts wedding={wedding} contract={contract} onAsk={setAsking} />
      {canEdit ? (
        <ContractSheet
          wedding={wedding}
          target={asking === "edit" ? contract : null}
          onClose={close}
        />
      ) : null}
      <ContractMoveSheet
        projectId={wedding.id}
        contract={contract}
        to={asking === "edit" ? null : asking}
        onClose={close}
      />
    </>
  );
}

/** One of the wedding's contracts, among those its reader may have. */
function ContractBody({
  wedding,
  contractId,
}: {
  readonly wedding: WeddingProjectStaffView;
  readonly contractId: string;
}) {
  const { contract, isPending, error, refetch } = useWeddingContract(wedding, contractId);
  const isKnown = useMe().data !== undefined;
  const goToSignIn = useGoToSignIn();
  if (contract) return <LoadedContract wedding={wedding} contract={contract} />;
  if (error) {
    return (
      <QueryErrorState
        error={error}
        onRetry={refetch}
        onSignIn={goToSignIn}
        signIn={{ title: SIGN_IN }}
        notFound={CONTRACT_NOT_FOUND}
      />
    );
  }
  if (isPending || !isKnown) return <PartLoading testID="contract-loading" />;
  return <EmptyState icon="file" {...CONTRACT_NOT_FOUND} testID="contract-none" />;
}

export interface ContractScreenProps {
  readonly projectId: string;
  readonly contractId: string;
  readonly tabBar?: ReactNode;
}

/**
 * One contract of a wedding (D-324): what is agreed and with whom, its paper, which lines of the budget it pays
 * for, and what can be done about where it stands. One that is not this person's, or that does not exist, reads
 * the same.
 *
 *   <ContractScreen projectId={projectId} contractId={contractId} tabBar={<AppTabBar />} />
 */
export function ContractScreen({ projectId, contractId, tabBar }: ContractScreenProps) {
  return (
    <WeddingPartScreen
      projectId={projectId}
      section="contracts"
      title="Contract"
      home={weddingContractsHref(projectId)}
      backLabel="Back to the contracts"
      signIn={SIGN_IN}
      notFound={CONTRACT_NOT_FOUND}
      tabBar={tabBar}
      testID="contract"
    >
      {(wedding) => <ContractBody wedding={wedding} contractId={contractId} />}
    </WeddingPartScreen>
  );
}
