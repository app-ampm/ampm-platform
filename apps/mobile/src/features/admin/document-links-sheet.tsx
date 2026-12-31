import { View } from "react-native";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useDocumentAdmin, useRevokeDocumentLink } from "@ampm/api-client";
import type { DocumentAdminDetail, DocumentAdminView } from "@ampm/core";
import { QueryErrorState, Section, Sheet, Skeleton, Stack, Text, useToast } from "@ampm/ui";

import { DocumentLinkRow } from "./document-link-row";
import {
  documentOwnerLabel,
  documentTypeLabel,
  fileFacts,
  formatMoment,
  visibilityLabel,
} from "./documents-admin.format";

/** What a visibility does not decide yet, said beside it (D-238). */
const VISIBILITY_NOTE =
  "For the record only. A client opens a file from their own proposal or agreement, whatever this says.";

function factsOf(document: DocumentAdminView): readonly FactRow[] {
  return [
    {
      key: "type",
      label: "What it is",
      value: documentTypeLabel(document.documentType),
      detail: fileFacts(document),
    },
    {
      key: "owner",
      label: "Belongs to",
      value: documentOwnerLabel(document.ownerType),
      detail: document.ownerId,
    },
    { key: "added", label: "Added", value: formatMoment(document.createdAt) },
    {
      key: "visibility",
      label: "Who can open it",
      value: visibilityLabel(document.visibility),
      detail: VISIBILITY_NOTE,
    },
  ];
}

function useRevoke(documentId: string) {
  const toast = useToast();
  const revoke = useRevokeDocumentLink(documentId);
  const run = (linkId: string): void => {
    revoke.mutate(linkId, {
      onSuccess: () => toast.show({ title: "Link closed", tone: "success" }),
      onError: () => toast.show({ title: "We couldn’t close the link", tone: "danger" }),
    });
  };
  return { run, pendingId: revoke.isPending ? revoke.variables : undefined };
}

function LinksList({ detail }: { readonly detail: DocumentAdminDetail }) {
  const revoke = useRevoke(detail.document.id);
  return (
    <Section title="Links to it" testID="document-links">
      {detail.links.length === 0 ? (
        <Text tone="muted">None yet. A link is made each time someone opens the file.</Text>
      ) : (
        <View className="border-b border-subtle">
          {detail.links.map((link) => (
            <DocumentLinkRow
              key={link.id}
              link={link}
              revoking={revoke.pendingId === link.id}
              onRevoke={revoke.run}
            />
          ))}
        </View>
      )}
    </Section>
  );
}

function SheetBody({ documentId }: { readonly documentId: string }) {
  const goToSignIn = useGoToSignIn();
  const detail = useDocumentAdmin(documentId);
  if (detail.isPending) return <Skeleton className="h-40 w-full" testID="document-loading" />;
  if (detail.isError) {
    return (
      <QueryErrorState
        error={detail.error}
        onRetry={() => void detail.refetch()}
        onSignIn={goToSignIn}
      />
    );
  }
  return (
    <Stack gap={8}>
      <FactRows items={factsOf(detail.data.document)} />
      <LinksList detail={detail.data} />
    </Stack>
  );
}

export interface DocumentLinksSheetProps {
  readonly document: DocumentAdminView | null;
  readonly onClose: () => void;
}

/**
 * One file: what it is, and the links made to it, newest first. A link still open can be closed.
 *
 *   <DocumentLinksSheet document={selected} onClose={close} />
 */
export function DocumentLinksSheet({ document, onClose }: DocumentLinksSheetProps) {
  return (
    <Sheet
      open={document !== null}
      onClose={onClose}
      title={document?.title ?? "File"}
      size="full"
      testID="document-sheet"
    >
      {document ? <SheetBody documentId={document.id} /> : null}
    </Sheet>
  );
}
