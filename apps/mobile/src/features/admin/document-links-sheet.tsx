import { useGoToSignIn } from "@/navigation/sign-in";
import { useDocumentAdmin, useRevokeDocumentLink } from "@ampm/api-client";
import type { DocumentAdminDetail, DocumentAdminView } from "@ampm/core";
import { EmptyState, QueryErrorState, Sheet, Skeleton, Stack, Text, useToast } from "@ampm/ui";

import { Field } from "./detail-field";
import { DocumentLinkRow } from "./document-link-row";
import {
  documentOwnerLabel,
  documentTypeLabel,
  fileFacts,
  formatMoment,
  visibilityLabel,
} from "./documents-admin.format";

const VISIBILITY_NOTE =
  "Shown for the record. A client reaches a file through their own proposal or agreement, whatever this says; it becomes a setting with the client documents screen.";

function FileFacts({ document }: { readonly document: DocumentAdminView }) {
  return (
    <Stack gap={3}>
      <Field label="File" value={fileFacts(document)} />
      <Field label="Type" value={documentTypeLabel(document.documentType)} />
      <Field
        label="Belongs to"
        value={`${documentOwnerLabel(document.ownerType)} · ${document.ownerId}`}
      />
      <Field label="Added" value={formatMoment(document.createdAt)} />
      <Stack gap={1}>
        <Field label="Visibility" value={visibilityLabel(document.visibility)} />
        <Text variant="caption" tone="muted">
          {VISIBILITY_NOTE}
        </Text>
      </Stack>
    </Stack>
  );
}

function useRevoke(documentId: string) {
  const toast = useToast();
  const revoke = useRevokeDocumentLink(documentId);
  const run = (linkId: string): void => {
    revoke.mutate(linkId, {
      onSuccess: () => toast.show({ title: "Link revoked", tone: "success" }),
      onError: () => toast.show({ title: "Could not revoke the link", tone: "danger" }),
    });
  };
  return { run, pendingId: revoke.isPending ? revoke.variables : undefined };
}

function LinksList({ detail }: { readonly detail: DocumentAdminDetail }) {
  const revoke = useRevoke(detail.document.id);
  return (
    <Stack gap={2} testID="document-links">
      <Text variant="eyebrow" tone="muted">
        Access links
      </Text>
      {detail.links.length === 0 ? (
        <EmptyState
          icon="external-link"
          title="No links yet"
          description="A link is made each time someone opens the file from its record."
        />
      ) : (
        detail.links.map((link) => (
          <DocumentLinkRow
            key={link.id}
            link={link}
            revoking={revoke.pendingId === link.id}
            onRevoke={revoke.run}
          />
        ))
      )}
    </Stack>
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
    <Stack gap={4}>
      <FileFacts document={detail.data.document} />
      <LinksList detail={detail.data} />
    </Stack>
  );
}

export interface DocumentLinksSheetProps {
  readonly document: DocumentAdminView | null;
  readonly onClose: () => void;
}

/** A file's facts and its access links, newest first, each still-open link with Revoke. */
export function DocumentLinksSheet({ document, onClose }: DocumentLinksSheetProps) {
  return (
    <Sheet
      open={document !== null}
      onClose={onClose}
      title={document?.title ?? "Document"}
      size="full"
      testID="document-sheet"
    >
      {document ? <SheetBody documentId={document.id} /> : null}
    </Sheet>
  );
}
