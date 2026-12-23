import { useAttachContractFile, useContractFileLink } from "@ampm/api-client";
import { DOCUMENT_UPLOAD_TYPES, type WeddingContract } from "@ampm/core";

import { PaperPanel } from "@/features/weddings/paper-panel";
import { useAttachPaper } from "@/features/weddings/use-attach-paper";

export interface ContractFileProps {
  readonly projectId: string;
  readonly contract: WeddingContract;
  readonly canAttach: boolean;
}

/**
 * The paper of a contract (D-324): the draft of it, and then the signed copy, each kept as a version of its own.
 *
 *   <ContractFile projectId={wedding.id} contract={contract} canAttach={rights.canAttach} />
 */
export function ContractFile({ projectId, contract, canAttach }: ContractFileProps) {
  const { file } = contract;
  const attach = useAttachPaper({
    attach: useAttachContractFile(projectId, contract),
    types: DOCUMENT_UPLOAD_TYPES,
    name: "the contract",
    said: file ? "The new version is attached" : "The contract is attached",
  });
  return (
    <PaperPanel
      title="The paper"
      paper={file}
      name={contract.title}
      link={useContractFileLink(projectId, contract)}
      attach={canAttach ? attach : undefined}
      testID="contract-file"
    />
  );
}
