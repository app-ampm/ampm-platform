import { useState, type ReactNode } from "react";

import { useMe } from "@ampm/api-client";
import type { WeddingContract, WeddingProjectStaffView } from "@ampm/core";
import { EmptyState, QueryErrorState } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { WeddingHead } from "@/features/weddings/wedding-head";

import { PartLoading, WeddingPartScreen } from "@/features/weddings/wedding-part-screen";
import { weddingContractsHref } from "@/features/weddings/weddings.format";
import { useGoToSignIn } from "@/navigation/sign-in";

import { ContractCovers } from "./contract-covers";
import { ContractFile } from "./contract-file";
import { ContractHeading, type ContractAsking } from "./contract-heading";
import { ContractInternal } from "./contract-internal";
import { ContractMoveSheet } from "./contract-move-sheet";
import { ContractSheet } from "./contract-sheet";
import { ContractStanding } from "./contract-standing";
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

/** Where the contract stands, its paper and what it pays for; what only the team notes stands beside them. */
function ContractParts({ wedding, contract, onAsk }: ContractPartsProps) {
  const rights = useContractPermissions(wedding).rightsOn(contract);
  return (
    <>
      <ContractHeading {...{ wedding, contract, rights, onAsk }} />
      <PageColumns
        look="close"
        main={
          <>
            <ContractStanding contract={contract} rights={rights} onAsk={onAsk} />
            {isWithSupplier(contract) ? (
              <ContractCovers wedding={wedding} contract={contract} canEdit={rights.canEdit} />
            ) : null}
          </>
        }
        side={
          <>
            <ContractFile projectId={wedding.id} contract={contract} canAttach={rights.canAttach} />
            <ContractInternal contract={contract} />
          </>
        }
      />
    </>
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

interface ContractBodyProps {
  readonly wedding: WeddingProjectStaffView;
  readonly contractId: string;
}

/** What stands in for a contract: it is on its way, did not come, or is not one its reader may have. */
function WithoutContract({ wedding, contractId }: ContractBodyProps) {
  const { isPending, error, refetch } = useWeddingContract(wedding, contractId);
  const isKnown = useMe().data !== undefined;
  const goToSignIn = useGoToSignIn();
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

/** One of the wedding's contracts, among those its reader may have. */
function ContractBody(props: ContractBodyProps) {
  const { wedding, contractId } = props;
  const { contract } = useWeddingContract(wedding, contractId);
  if (contract) return <LoadedContract wedding={wedding} contract={contract} />;
  return (
    <>
      <WeddingHead wedding={wedding} section="contracts" record="Contract" />
      <WithoutContract {...props} />
    </>
  );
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
      backLabel="Contracts"
      signIn={SIGN_IN}
      notFound={CONTRACT_NOT_FOUND}
      tabBar={tabBar}
      hasOwnHead
      testID="contract"
    >
      {(wedding) => <ContractBody wedding={wedding} contractId={contractId} />}
    </WeddingPartScreen>
  );
}
