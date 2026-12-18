import { useState } from "react";

import { usePublishLegalDocument } from "@ampm/api-client";
import {
  isAppError,
  parseLegalBody,
  type LegalDocumentAdminView,
  type LegalDocumentKind,
} from "@ampm/core";
import { Button, Card, ConfirmSheet, ListItem, Stack, StatusChip, Text, useToast } from "@ampm/ui";

import { LegalBlocks } from "./legal-blocks";
import { LegalTextSheet, type LegalTextSheetMode } from "./legal-text-sheet";
import {
  draftLine,
  LEGAL_KIND_LABEL,
  publishedLine,
  publishWarning,
  unpublishedLine,
  type LegalTextVersions,
} from "./legal-texts.format";

export interface LegalTextPanelProps {
  readonly kind: LegalDocumentKind;
  readonly versions: LegalTextVersions;
  readonly canEdit: boolean;
}

function InForce({
  kind,
  document,
}: {
  kind: LegalDocumentKind;
  document: LegalDocumentAdminView | null;
}) {
  const [isOpen, setOpen] = useState(false);
  if (!document) return <Text tone="muted">{unpublishedLine(kind)}</Text>;
  return (
    <Stack gap={3} testID="legal-text-in-force">
      <Stack gap={1}>
        <Text variant="label">In force</Text>
        <Text tone="muted">{publishedLine(document)}</Text>
      </Stack>
      <Button variant="ghost" size="sm" onPress={() => setOpen(!isOpen)} testID="legal-text-read">
        {isOpen ? "Hide the text" : "Read the text"}
      </Button>
      {isOpen ? <LegalBlocks blocks={parseLegalBody(document.body)} /> : null}
    </Stack>
  );
}

interface DraftProps {
  readonly draft: LegalDocumentAdminView;
  readonly canEdit: boolean;
  readonly onEdit: () => void;
}

/** Publishing a draft behind its confirmation. */
function usePublishDraft(draft: LegalDocumentAdminView) {
  const toast = useToast();
  const publish = usePublishLegalDocument();
  const [isConfirming, setConfirming] = useState(false);
  const confirm = () =>
    publish.mutate(draft.id, {
      onSuccess: (published) => {
        setConfirming(false);
        toast.show({ title: `Version ${published.version} published`, tone: "success" });
      },
      onError: (error) =>
        toast.show({
          title: isAppError(error) ? error.message : "Could not publish",
          tone: "danger",
        }),
    });
  return { isConfirming, setConfirming, confirm, pending: publish.isPending };
}

function Draft({ draft, canEdit, onEdit }: DraftProps) {
  const { isConfirming, setConfirming, confirm, pending } = usePublishDraft(draft);
  return (
    <Card padding="md" testID="legal-text-draft">
      <Stack gap={3}>
        <Stack gap={1}>
          <StatusChip label="Draft" tone="warning" size="sm" />
          <Text tone="muted">{draftLine(draft)}</Text>
        </Stack>
        {canEdit ? (
          <Stack gap={2} className="flex-row flex-wrap">
            <Button variant="secondary" onPress={onEdit} testID="legal-text-edit">
              Edit draft
            </Button>
            <Button onPress={() => setConfirming(true)} testID="legal-text-publish">
              Publish
            </Button>
          </Stack>
        ) : null}
      </Stack>
      <ConfirmSheet
        open={isConfirming}
        onClose={() => setConfirming(false)}
        title={`Publish the ${LEGAL_KIND_LABEL[draft.kind].toLowerCase()}?`}
        description={publishWarning(draft.kind, draft.version)}
        confirmLabel="Publish"
        loading={pending}
        onConfirm={confirm}
        testID="legal-text-publish-confirm"
      />
    </Card>
  );
}

function History({ history }: { readonly history: readonly LegalDocumentAdminView[] }) {
  if (history.length === 0) return null;
  return (
    <Stack gap={2}>
      <Text variant="label">Earlier versions</Text>
      <Card padding="sm">
        {history.map((document) => (
          <ListItem
            key={document.id}
            title={publishedLine(document)}
            testID={`legal-text-${document.version}`}
          />
        ))}
      </Card>
    </Stack>
  );
}

/**
 * One legal text in the admin console (D-242): the version in force, the draft being written with its
 * Edit and Publish, and the earlier versions. A new version starts from the text in force.
 */
export function LegalTextPanel({ kind, versions, canEdit }: LegalTextPanelProps) {
  const [mode, setMode] = useState<LegalTextSheetMode>(null);
  const { inForce, draft, history } = versions;
  return (
    <Stack gap={4} testID={`legal-text-panel-${kind}`}>
      <Card padding="md">
        <InForce kind={kind} document={inForce} />
      </Card>
      {draft ? (
        <Draft draft={draft} canEdit={canEdit} onEdit={() => setMode({ kind: "edit", draft })} />
      ) : canEdit ? (
        <Button
          variant="secondary"
          onPress={() => setMode({ kind: "new", text: kind, from: inForce?.body ?? "" })}
          testID="legal-text-new"
        >
          Start a new version
        </Button>
      ) : null}
      <History history={history} />
      <LegalTextSheet mode={mode} onClose={() => setMode(null)} />
    </Stack>
  );
}
