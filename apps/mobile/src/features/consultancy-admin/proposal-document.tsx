import { View } from "react-native";

import {
  useAttachProposalDocument,
  useProposalDocumentLink,
  useStaffAccess,
} from "@ampm/api-client";
import {
  DOCUMENT_UPLOAD_TYPES,
  MAX_DOCUMENT_UPLOAD_BYTES,
  type HotelProposalInternalView,
} from "@ampm/core";
import { Button, pickFile, Row, Stack, Text, useToast } from "@ampm/ui";

import { ProposalThread } from "../consultancy/proposal-thread";
import { isThreadOpen } from "../consultancy/proposal.format";
import { OpenLinkButton } from "../hotels-admin/open-link-button";
import { errorMessage } from "./consultancy-admin.form";
import { useProposalAccess } from "./use-record-access";

const LIMIT_MB = MAX_DOCUMENT_UPLOAD_BYTES / (1024 * 1024);
/** The staff row of client-visible comments; Hotel holds it for hotel threads (permission matrix §5.9). */
const THREAD_READ = "creative.comments_client_visible_replies.read";

interface ProposalProps {
  readonly proposal: HotelProposalInternalView;
}

/** Pick the proposal document and upload it; the size is checked here so a too-big file never uploads. */
function useAttach(proposal: ProposalProps["proposal"]) {
  const toast = useToast();
  const attach = useAttachProposalDocument(proposal.id);
  const replacing = proposal.documentId !== null;
  const choose = async (): Promise<void> => {
    if (attach.isPending) return;
    const picked = await pickFile(DOCUMENT_UPLOAD_TYPES.join(","));
    if (!picked) {
      toast.show({ title: "Attach the document from the web workspace", tone: "info" });
      return;
    }
    if (picked.sizeBytes > MAX_DOCUMENT_UPLOAD_BYTES) {
      toast.show({ title: `This file is over the ${LIMIT_MB} MB limit`, tone: "danger" });
      return;
    }
    attach.mutate(
      { file: picked.file },
      {
        onSuccess: () =>
          toast.show({
            title: replacing ? "Document replaced" : "Document attached",
            tone: "success",
          }),
        onError: (error) =>
          toast.show({
            title: errorMessage(error, "Could not attach the document"),
            tone: "danger",
          }),
      },
    );
  };
  return { choose, pending: attach.isPending };
}

function AttachButton({ proposal }: ProposalProps) {
  const attach = useAttach(proposal);
  const hasDocument = proposal.documentId !== null;
  return (
    <Button
      variant={hasDocument ? "link" : "secondary"}
      size="sm"
      icon="paperclip"
      loading={attach.pending}
      onPress={() => void attach.choose()}
    >
      {hasDocument ? "Replace document" : "Attach document"}
    </Button>
  );
}

/**
 * The proposal document AMPM prepares for a version (CP-10, D-228): attached or replaced while the
 * version is a draft (a PDF or an image) by who may correct it, then opened by anyone who reads proposals through a
 * 15-minute link. A shared version's document never changes.
 */
export function ProposalDocumentControls({ proposal }: ProposalProps) {
  const link = useProposalDocumentLink("staff");
  const canAttach = useProposalAccess().canUpdate && proposal.status === "draft";
  const hasDocument = proposal.documentId !== null;
  if (!canAttach && !hasDocument) return null;
  return (
    <Stack gap={2}>
      {canAttach && !hasDocument ? (
        <Text variant="bodySmall" tone="body">
          Attach the proposal document (PDF, JPEG or PNG) before you send it.
        </Text>
      ) : null}
      <Row gap={2} wrap>
        {hasDocument ? (
          <OpenLinkButton link={link} id={proposal.id} inBrowser name="the proposal document" />
        ) : null}
        {canAttach ? <AttachButton proposal={proposal} /> : null}
      </Row>
    </Stack>
  );
}

/**
 * The client-visible comment thread on a shared version, for staff whose grant reaches hotel threads
 * (Hotel, a planner on their weddings, the Super Admin); a draft has no thread yet.
 */
export function StaffProposalThread({ proposal }: ProposalProps) {
  const canRead = useStaffAccess().holdsFor(THREAD_READ, { subjects: ["hotel"] });
  if (!canRead || proposal.status === "draft") return null;
  return (
    <View className="pt-4">
      <ProposalThread
        proposalId={proposal.id}
        side="staff"
        isOpen={isThreadOpen(proposal.status)}
      />
    </View>
  );
}
