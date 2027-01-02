import { useState, type ReactNode } from "react";

import { useDeleteHotelReference, useHotelReferences, useStaffHotel } from "@ampm/api-client";
import type { WeddingReferenceView } from "@ampm/core";
import {
  Button,
  ConfirmSheet,
  QueryErrorState,
  Screen,
  Section,
  Skeleton,
  Stack,
  Text,
  useToast,
} from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { PageColumns } from "@/components/page-columns";
import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";
import { useGoToSignIn } from "@/navigation/sign-in";

import { HotelStillThere } from "./hotel-gone";
import { HotelRecordHeader } from "./hotel-record-header";
import { ReferenceEditSheet } from "./reference-edit-sheet";
import { ReferenceRow } from "./reference-row";
import {
  pastWeddingsHeading,
  referencesClientView,
  referenceTitle,
  shownSummary,
} from "./references.format";
import { useReferencePermissions, type ReferencePermissions } from "./use-reference-permissions";

function ReferencesLoading() {
  return (
    <Stack gap={4.5} testID="references-loading">
      <Skeleton className="h-40 w-full rounded-md" />
      <Skeleton className="h-24 w-full rounded-md" />
    </Stack>
  );
}

/** What clients see of the hotel's past weddings today, and the rule that decides it (GP-20). */
function ReferencesClientViewPanel({
  references,
}: {
  readonly references: readonly WeddingReferenceView[];
}) {
  const view = referencesClientView(references);
  const facts: FactRow[] = [
    { key: "ready", label: "Ready to show", value: `${view.ready}`, count: view.ready },
    {
      key: "consent",
      label: "Need a yes",
      value: `${view.awaitingConsent}`,
      count: view.awaitingConsent,
    },
  ].flatMap(({ count, ...fact }) => (count > 0 ? [fact] : []));
  return (
    <Panel title="What clients see" testID="references-client-view">
      <Text weight="semibold" tone="primary" testID="references-shown">
        {shownSummary(view)}
      </Text>
      {facts.length > 0 ? <FactRows isNarrow items={facts} /> : null}
      <Text tone="muted" className="text-md">
        A past wedding shows on the hotel’s page only once the couple’s yes is on file and you
        choose to show it.
      </Text>
    </Panel>
  );
}

/** The add, edit and remove state for the list, kept out of the view. */
function useReferenceEditing(hotelId: string) {
  const toast = useToast();
  const remove = useDeleteHotelReference(hotelId);
  const [editing, setEditing] = useState<{ readonly item: WeddingReferenceView | null } | null>(
    null,
  );
  const [deleting, setDeleting] = useState<WeddingReferenceView | null>(null);
  const confirmDelete = (): void => {
    if (!deleting || remove.isPending) return;
    const title = referenceTitle(deleting);
    remove.mutate(deleting.id, {
      onSuccess: () => {
        toast.show({ title: `The ${title} was removed`, tone: "success" });
        setDeleting(null);
      },
      onError: () => toast.show({ title: "Could not remove the wedding", tone: "danger" }),
    });
  };
  return { editing, setEditing, deleting, setDeleting, confirmDelete, pending: remove.isPending };
}

/** Asked before a past wedding is removed. */
function ReferenceRemoveConfirm({
  reference,
  pending,
  onClose,
  onConfirm,
}: {
  readonly reference: WeddingReferenceView | null;
  readonly pending: boolean;
  readonly onClose: () => void;
  readonly onConfirm: () => void;
}) {
  return (
    <ConfirmSheet
      open={reference !== null}
      onClose={onClose}
      title={reference ? `Remove the ${referenceTitle(reference)}?` : "Remove this wedding?"}
      description="It leaves the hotel, and the hotel’s page if clients see it."
      confirmLabel="Remove"
      destructive
      loading={pending}
      onConfirm={onConfirm}
      testID="reference-remove"
    />
  );
}

interface ReferencesListProps {
  readonly hotelId: string;
  readonly references: readonly WeddingReferenceView[];
  readonly permissions: ReferencePermissions;
}

/** The weddings one under another, ruled, straight on the page. */
function ReferenceRows({
  hotelId,
  references,
  permissions,
  onEdit,
  onDelete,
}: ReferencesListProps & {
  readonly onEdit: (reference: WeddingReferenceView) => void;
  readonly onDelete: (reference: WeddingReferenceView) => void;
}) {
  if (references.length === 0) {
    return (
      <Text tone="muted">
        {permissions.canCreate
          ? "None yet. Add a wedding this hotel has held, so clients see what it can do."
          : "None yet."}
      </Text>
    );
  }
  const rows = references.map((reference) => (
    <ReferenceRow
      key={reference.id}
      hotelId={hotelId}
      reference={reference}
      canUpdate={permissions.canUpdate}
      canDelete={permissions.canDelete}
      onEdit={() => onEdit(reference)}
      onDelete={() => onDelete(reference)}
    />
  ));
  return <RowList>{rows}</RowList>;
}

/** The weddings the hotel has held, newest first, with their add, edit and remove. */
function ReferencesList({ hotelId, references, permissions }: ReferencesListProps) {
  const m = useReferenceEditing(hotelId);
  return (
    <Section
      title={pastWeddingsHeading(references.length)}
      trailing={
        permissions.canCreate ? (
          <Button
            variant="link"
            size="sm"
            onPress={() => m.setEditing({ item: null })}
            testID="reference-section-add"
          >
            Add a wedding
          </Button>
        ) : undefined
      }
      testID="reference-section"
    >
      <ReferenceRows
        hotelId={hotelId}
        references={references}
        permissions={permissions}
        onEdit={(item) => m.setEditing({ item })}
        onDelete={m.setDeleting}
      />
      <ReferenceEditSheet
        hotelId={hotelId}
        open={m.editing !== null}
        reference={m.editing?.item ?? null}
        onClose={() => m.setEditing(null)}
      />
      <ReferenceRemoveConfirm
        reference={m.deleting}
        pending={m.pending}
        onClose={() => m.setDeleting(null)}
        onConfirm={m.confirmDelete}
      />
    </Section>
  );
}

function ReferencesBody({ hotelId }: { readonly hotelId: string }) {
  const references = useHotelReferences(hotelId);
  const permissions = useReferencePermissions();
  const goToSignIn = useGoToSignIn();
  if (references.isPending) return <ReferencesLoading />;
  if (references.isError) {
    return (
      <QueryErrorState
        error={references.error}
        onRetry={() => void references.refetch()}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to open this hotel",
          description: "Your session has ended. Sign in again to continue.",
        }}
      />
    );
  }
  return (
    <PageColumns
      look="close"
      ratio={1.9}
      main={
        <ReferencesList hotelId={hotelId} references={references.data} permissions={permissions} />
      }
      side={<ReferencesClientViewPanel references={references.data} />}
      testID="references-split"
    />
  );
}

export interface HotelReferencesScreenProps {
  readonly hotelId: string;
  readonly tabBar?: ReactNode;
}

/**
 * A hotel's Past weddings tab (TW-22, feature 9.3): the weddings it has held, shown to clients only once
 * the couple's consent is on file and staff choose to show them (GP-20). Read by SA, SM, HT and PM;
 * changed by SA and HT, gated server-side.
 *
 *   <HotelReferencesScreen hotelId={id} tabBar={<AppTabBar />} />
 */
export function HotelReferencesScreen({ hotelId, tabBar }: HotelReferencesScreenProps) {
  const hotel = useStaffHotel(hotelId);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={<HotelRecordHeader hotelId={hotelId} section="references" hotel={hotel.data} />}
    >
      <HotelStillThere hotel={hotel}>
        <ReferencesBody hotelId={hotelId} />
      </HotelStillThere>
    </Screen>
  );
}
