import type { ReactNode } from "react";
import { useRouter } from "expo-router";
import { View } from "react-native";

import { useStaffEnquiry, useStaffProposals } from "@ampm/api-client";
import type { HotelEnquiryStaffDetailView, HotelProposalInternalView } from "@ampm/core";
import { EmptyState, QueryErrorState, Screen, ScreenHeader, Skeleton, Stack } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";
import { useIsMeKnown } from "@/navigation/use-is-new-look";
import { usePageLink } from "@/navigation/use-page-link";

import { isLiveProposal, ROLE_WITHOUT_GRANT } from "./consultancy-admin.format";
import { ProposalEditor } from "./proposal-editor";
import { clientPreviewHref, enquiryHref, proposalEditorHref } from "./queue-filter";
import { useEnquiryClient } from "./use-enquiry-client";
import { useProposalAccess } from "./use-record-access";

export interface ProposalEditorScreenProps {
  readonly enquiryId: string;
  /** The draft to change; none to write a new proposal. */
  readonly proposalId: string | undefined;
}

/** The page's frame while there is no proposal on it to write. */
function EditorFrame({
  onBack,
  children,
}: {
  readonly onBack: () => void;
  readonly children: ReactNode;
}) {
  return (
    <Screen
      width="wide"
      header={<ScreenHeader title="Proposal" onBack={onBack} backLabel="The request" />}
    >
      {children}
    </Screen>
  );
}

function EditorLoading() {
  return (
    <View testID="proposal-editor-loading">
      <PageColumns
        look="close"
        ratio={1.7}
        main={
          <Stack gap={5}>
            <Skeleton className="h-9 w-40" />
            <Skeleton className="h-72 w-full rounded-md" />
          </Stack>
        }
        side={<Skeleton className="h-72 w-full rounded-md" />}
      />
    </View>
  );
}

/** Whether the reader may write a new proposal, or change this draft; null until it is known who they are. */
function useMayWrite(proposalId: string | undefined): boolean | null {
  const isMeKnown = useIsMeKnown();
  const { canCreate, canUpdate } = useProposalAccess();
  if (!isMeKnown) return null;
  return proposalId ? canUpdate : canCreate;
}

/** The page as a role that only reads proposals finds it, by an address someone sent them. */
function ForReaders({ onLeave }: { readonly onLeave: () => void }) {
  return (
    <EditorFrame onBack={onLeave}>
      <EmptyState
        icon="lock"
        title="Proposals are the hotel team’s to write"
        description="You can read them on the enquiry."
        action={{ label: "Back to the request", onPress: onLeave }}
      />
    </EditorFrame>
  );
}

/**
 * Writes a proposal on its own page (AProposalEdit): a new one, or a draft already saved. A version the
 * client has can't change, and a second proposal can't stand beside a live one, so each says so instead, as
 * it does for a role that only reads proposals.
 *
 *   <ProposalEditorScreen enquiryId={id} proposalId={version} />
 */
export function ProposalEditorScreen({ enquiryId, proposalId }: ProposalEditorScreenProps) {
  const enquiry = useStaffEnquiry(enquiryId);
  const proposals = useStaffProposals(enquiryId);
  const goToSignIn = useGoToSignIn();
  const leave = useBackTo(enquiryHref(enquiryId, null));
  const mayWrite = useMayWrite(proposalId);
  const failed = [enquiry, proposals].find((query) => query.isError);
  if (failed)
    return (
      <EditorFrame onBack={leave}>
        <QueryErrorState
          error={failed.error}
          onRetry={() => void failed.refetch()}
          onSignIn={goToSignIn}
          notFound={{ title: "Enquiry not found" }}
          forbidden={ROLE_WITHOUT_GRANT}
        />
      </EditorFrame>
    );
  const versions = proposals.data?.items;
  // A draft just saved is on its way into the list.
  const isArriving =
    proposals.isFetching &&
    proposalId !== undefined &&
    !versions?.some((version) => version.id === proposalId);
  if (!enquiry.data || !versions || isArriving || mayWrite === null)
    return (
      <EditorFrame onBack={leave}>
        <EditorLoading />
      </EditorFrame>
    );
  if (!mayWrite) return <ForReaders onLeave={leave} />;
  return (
    <LoadedEditor
      enquiry={enquiry.data}
      versions={versions}
      proposalId={proposalId}
      onLeave={leave}
    />
  );
}

interface LoadedProps {
  readonly enquiry: HotelEnquiryStaffDetailView;
  readonly versions: readonly HotelProposalInternalView[];
  readonly proposalId: string | undefined;
  readonly onLeave: () => void;
}

function LoadedEditor({ enquiry, versions, proposalId, onLeave }: LoadedProps) {
  const router = useRouter();
  const link = usePageLink();
  const { callName } = useEnquiryClient(enquiry);
  const opened = versions.find((version) => version.id === proposalId) ?? null;
  const live = versions.find((version) => isLiveProposal(version.status));
  const isWritable = proposalId ? opened?.status === "draft" : live === undefined;
  if (!isWritable)
    return (
      <EditorFrame onBack={onLeave}>
        <NotWritable
          proposal={opened ?? live}
          onLeave={onLeave}
          onOpen={(id) => router.replace(proposalEditorHref(enquiry.id, id))}
        />
      </EditorFrame>
    );
  return (
    <ProposalEditor
      key={proposalId ?? "new"}
      enquiry={enquiry}
      proposal={opened}
      callName={callName}
      onCreated={(id) => router.setParams({ version: id })}
      onLeave={onLeave}
      preview={link(clientPreviewHref(enquiry.id))}
    />
  );
}

/** Why there is nothing to write here, with the way on: the draft that stands, or the enquiry. */
function NotWritable({
  proposal,
  onLeave,
  onOpen,
}: {
  readonly proposal: HotelProposalInternalView | undefined;
  readonly onLeave: () => void;
  readonly onOpen: (proposalId: string) => void;
}) {
  if (!proposal)
    return (
      <EmptyState
        icon="file"
        title="This proposal isn’t here"
        action={{ label: "Back to the request", onPress: onLeave }}
      />
    );
  const { id, versionNumber, status } = proposal;
  if (status === "draft")
    return (
      <EmptyState
        icon="file"
        title={`Draft ${versionNumber} is already started`}
        description="An enquiry has one proposal at a time: carry on with this one."
        action={{ label: `Open draft ${versionNumber}`, onPress: () => onOpen(id) }}
      />
    );
  return (
    <EmptyState
      icon="send"
      title={`Version ${versionNumber} has been sent`}
      description="A version the client has can’t change. Revise it from the enquiry to write the next one."
      action={{ label: "Back to the request", onPress: onLeave }}
    />
  );
}
