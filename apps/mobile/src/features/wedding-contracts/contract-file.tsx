import { useAttachContractFile, useContractFileLink } from "@ampm/api-client";
import { DOCUMENT_UPLOAD_TYPES, formatDay, type WeddingContract } from "@ampm/core";
import { Button, Row, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { OpenLinkButton } from "@/features/hotels-admin/open-link-button";
import { useAttachPaper } from "@/features/weddings/use-attach-paper";

export interface ContractFileProps {
  readonly projectId: string;
  readonly contract: WeddingContract;
  readonly canAttach: boolean;
}

/** Opens the paper through a 15-minute link: each press is a link of its own. */
function OpenPaper({ projectId, contract }: Omit<ContractFileProps, "canAttach">) {
  const link = useContractFileLink(projectId, contract);
  return (
    <OpenLinkButton
      link={{
        isPending: link.isPending,
        mutate: (_id, callbacks) => link.mutate(undefined, callbacks),
      }}
      id={contract.id}
      inBrowser
      name={contract.title}
      testID="contract-file-open"
    />
  );
}

/**
 * The paper of a contract (D-324): the draft of it, and then the signed copy, each kept as a version of its own.
 *
 *   <ContractFile projectId={wedding.id} contract={contract} canAttach={rights.canAttach} />
 */
export function ContractFile({ projectId, contract, canAttach }: ContractFileProps) {
  const { file } = contract;
  const { choose, isPending } = useAttachPaper({
    attach: useAttachContractFile(projectId, contract),
    types: DOCUMENT_UPLOAD_TYPES,
    name: "the contract",
    said: file ? "The new version is attached" : "The contract is attached",
  });
  return (
    <Panel title="The paper" testID="contract-file">
      {file ? (
        <Row gap={3} justify="between">
          <Stack className="min-w-0 flex-1">
            <Text weight="bold">{`Version ${file.versionNumber}`}</Text>
            <Text tone="muted" className="text-md">{`Attached ${formatDay(file.addedAt)}`}</Text>
          </Stack>
          <OpenPaper projectId={projectId} contract={contract} />
        </Row>
      ) : (
        <Text tone="muted">
          {canAttach ? "Nothing attached yet. A PDF, or a picture of it." : "Nothing attached yet."}
        </Text>
      )}
      {canAttach ? (
        <Row>
          <Button
            variant={file ? "ghost" : "secondary"}
            size="sm"
            icon="paperclip"
            loading={isPending}
            onPress={choose}
            testID="contract-file-attach"
          >
            {file ? "Attach a newer version" : "Attach it"}
          </Button>
        </Row>
      ) : null}
    </Panel>
  );
}
