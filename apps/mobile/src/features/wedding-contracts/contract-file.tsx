import { useAttachContractFile, useContractFileLink } from "@ampm/api-client";
import {
  DOCUMENT_UPLOAD_TYPES,
  formatDay,
  MAX_DOCUMENT_UPLOAD_BYTES,
  type WeddingContract,
} from "@ampm/core";
import { Button, pickFile, Row, Stack, Text, useToast } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { OpenLinkButton } from "@/features/hotels-admin/open-link-button";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

export interface ContractFileProps {
  readonly projectId: string;
  readonly contract: WeddingContract;
  readonly canAttach: boolean;
}

const LIMIT_MB = MAX_DOCUMENT_UPLOAD_BYTES / (1024 * 1024);

/** Picks its paper in a browser and sends it; one that is too big never leaves the machine. */
function useAttach({ projectId, contract }: Omit<ContractFileProps, "canAttach">) {
  const toast = useToast();
  const attach = useAttachContractFile(projectId, contract);
  const change = useSheetChange(() => undefined);
  const choose = async (): Promise<void> => {
    if (attach.isPending) return;
    const picked = await pickFile(DOCUMENT_UPLOAD_TYPES.join(","));
    if (!picked) {
      toast.show({ title: "Attach the contract from the website", tone: "info" });
      return;
    }
    if (picked.sizeBytes > MAX_DOCUMENT_UPLOAD_BYTES) {
      toast.show({ title: `This file is over the ${LIMIT_MB} MB limit`, tone: "danger" });
      return;
    }
    change(attach, { file: picked.file }, () => ({
      title: contract.file ? "The new version is attached" : "The contract is attached",
      tone: "success",
    }));
  };
  return { choose: () => void choose(), isPending: attach.isPending };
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
  const { choose, isPending } = useAttach({ projectId, contract });
  const { file } = contract;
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
