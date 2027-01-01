import { useState } from "react";

import { usePublishLegalDocument } from "@ampm/api-client";
import { parseLegalBody, type LegalDocumentAdminView, type LegalDocumentKind } from "@ampm/core";
import { Button, ConfirmSheet, ListItem, Row, Stack, Text, useToast } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";

import { LegalBlocks } from "./legal-blocks";
import { LegalTextSheet, type LegalTextSheetMode } from "./legal-text-sheet";
import {
  draftLine,
  LEGAL_KIND_NAME,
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
  readonly kind: LegalDocumentKind;
  readonly document: LegalDocumentAdminView | null;
}) {
  const [isOpen, setOpen] = useState(false);
  if (!document) return <Text>{unpublishedLine(kind)}</Text>;
  return (
    <Stack gap={3.5} align="start" testID="legal-text-in-force">
      <Text>{publishedLine(document)}</Text>
      <Button
        variant="secondary"
        size="sm"
        onPress={() => setOpen(!isOpen)}
        testID="legal-text-read"
      >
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
        toast.show({ title: `Version ${published.version} is on the website`, tone: "success" });
      },
      onError: () => toast.show({ title: "We couldn’t publish it. Try again.", tone: "danger" }),
    });
  return { isConfirming, setConfirming, confirm, pending: publish.isPending };
}

function Draft({ draft, canEdit, onEdit }: DraftProps) {
  const { isConfirming, setConfirming, confirm, pending } = usePublishDraft(draft);
  return (
    <Panel
      title="The next version"
      trailing={<StatusMark label="Draft" tone="neutral" />}
      testID="legal-text-draft"
    >
      <Text>{draftLine(draft)}</Text>
      {canEdit ? (
        <Row gap={2.5} wrap className="pt-1">
          <Button onPress={() => setConfirming(true)} testID="legal-text-publish">
            Put it on the website
          </Button>
          <Button variant="secondary" onPress={onEdit} testID="legal-text-edit">
            Change the draft
          </Button>
        </Row>
      ) : null}
      <ConfirmSheet
        open={isConfirming}
        onClose={() => setConfirming(false)}
        title={`Publish the ${LEGAL_KIND_NAME[draft.kind]}?`}
        description={publishWarning(draft.kind, draft.version)}
        confirmLabel="Publish"
        loading={pending}
        onConfirm={confirm}
        testID="legal-text-publish-confirm"
      />
    </Panel>
  );
}

function Earlier({ history }: { readonly history: readonly LegalDocumentAdminView[] }) {
  if (history.length === 0) return null;
  return (
    <Panel title="Earlier versions">
      <RowList>
        {history.map((document) => (
          <ListItem
            key={document.id}
            tone="plain"
            title={document.version}
            subtitle={publishedLine(document)}
            testID={`legal-text-${document.version}`}
          />
        ))}
      </RowList>
    </Panel>
  );
}

/**
 * One legal text (D-242): the version on the website now, the next one being written, and the earlier
 * ones. A new version starts from the text on the website.
 *
 *   <LegalTextPanel kind="privacy" versions={versionsOf(items, "privacy")} canEdit={canEdit} />
 */
export function LegalTextPanel({ kind, versions, canEdit }: LegalTextPanelProps) {
  const [mode, setMode] = useState<LegalTextSheetMode>(null);
  const { inForce, draft, history } = versions;
  return (
    <Stack gap={6} testID={`legal-text-panel-${kind}`}>
      <Panel
        title="On the website now"
        trailing={
          !draft && canEdit ? (
            <Button
              variant="secondary"
              size="sm"
              onPress={() => setMode({ kind: "new", text: kind, from: inForce?.body ?? "" })}
              testID="legal-text-new"
            >
              Write a new version
            </Button>
          ) : null
        }
      >
        <InForce key={kind} kind={kind} document={inForce} />
      </Panel>
      {draft ? (
        <Draft draft={draft} canEdit={canEdit} onEdit={() => setMode({ kind: "edit", draft })} />
      ) : null}
      <Earlier history={history} />
      <LegalTextSheet mode={mode} onClose={() => setMode(null)} />
    </Stack>
  );
}
