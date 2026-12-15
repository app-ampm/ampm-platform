import { useState, type ReactNode } from "react";

import { AppError } from "@ampm/core";
import { ConfirmSheet, useToast } from "@ampm/ui";

import { SubresourceRow, SubresourceSection } from "./subresource-section";

/** The minimum a managed subresource needs: a stable id and a display name. */
interface SubresourceItem {
  readonly id: string;
  readonly name: string;
}

/**
 * A removal keyed by the subresource's id: a contact's soft delete (useDeleteContact), or a room's or
 * venue's Retire (useRetireHotelRow, D-200), refused while live rate cards price it.
 */
export interface RemoveAction {
  readonly isPending: boolean;
  readonly mutate: (
    id: string,
    callbacks: { readonly onSuccess: () => void; readonly onError: (error: Error) => void },
  ) => void;
}

/** How a removal reads: its verb ("Remove", "Retire") and what the confirm says it does. */
export interface RemoveCopy {
  readonly verb: string;
  readonly done: string;
  readonly description: (noun: string) => string;
}

const REMOVE_COPY: RemoveCopy = {
  verb: "Remove",
  done: "removed",
  description: (noun) => `This removes the ${noun} from the hotel.`,
};

/** The refusal's first detail (a Retire's count of the rate items that price the row), else none. */
function refusalDetail(error: Error): string | undefined {
  return error instanceof AppError ? error.details?.[0]?.message : undefined;
}

export interface ManagedSectionProps<T extends SubresourceItem> {
  readonly title: string;
  readonly items: readonly T[];
  readonly summaryOf: (item: T) => string;
  /** How many lines a row's summary may wrap to (a narrow side column); default 1. */
  readonly summaryLines?: number | undefined;
  /** A side column's smaller title (see `SubresourceSection`). */
  readonly compact?: boolean | undefined;
  /** An optional chip beside the name, e.g. "Primary" for the primary contact. */
  readonly tagOf?: ((item: T) => string | undefined) | undefined;
  readonly addLabel: string;
  readonly emptyText: string;
  /** A persistent "never shown to clients" marker for a RESTRICTED collection (e.g. contacts). */
  readonly internalNote?: string | undefined;
  /** The singular noun for the confirm copy, e.g. "room category". */
  readonly noun: string;
  readonly testIdPrefix: string;
  readonly remove: RemoveAction;
  /** How the removal reads; "Remove" by default. */
  readonly removeCopy?: RemoveCopy | undefined;
  readonly renderEditor: (args: {
    readonly open: boolean;
    readonly item: T | null;
    readonly onClose: () => void;
  }) => ReactNode;
}

/** The add / edit / delete state for one managed section, kept out of the view. */
function useManagedSection<T extends SubresourceItem>(
  remove: RemoveAction,
  noun: string,
  copy: RemoveCopy,
) {
  const toast = useToast();
  const [editing, setEditing] = useState<{ readonly item: T | null } | null>(null);
  const [deleting, setDeleting] = useState<T | null>(null);
  const confirmDelete = (): void => {
    if (!deleting || remove.isPending) return;
    const { name } = deleting;
    remove.mutate(deleting.id, {
      onSuccess: () => {
        toast.show({ title: `${name} ${copy.done}`, tone: "success" });
        setDeleting(null);
      },
      onError: (error) =>
        toast.show({
          title: `Could not ${copy.verb.toLowerCase()} the ${noun}`,
          description: refusalDetail(error),
          tone: "danger",
        }),
    });
  };
  const confirm = {
    name: deleting?.name,
    copy,
    pending: remove.isPending,
    onClose: () => setDeleting(null),
    onConfirm: confirmDelete,
  };
  return { editing, setEditing, setDeleting, confirm };
}

/** The confirm shown before a subresource is removed (gold outline, never red). */
function SubresourceDeleteConfirm({
  name,
  noun,
  copy,
  pending,
  onClose,
  onConfirm,
  testID,
}: {
  readonly name: string | undefined;
  readonly noun: string;
  readonly copy: RemoveCopy;
  readonly pending: boolean;
  readonly onClose: () => void;
  readonly onConfirm: () => void;
  readonly testID: string;
}) {
  return (
    <ConfirmSheet
      open={name !== undefined}
      onClose={onClose}
      title={name ? `${copy.verb} ${name}?` : `${copy.verb} ${noun}?`}
      description={copy.description(noun)}
      confirmLabel={copy.verb}
      destructive
      loading={pending}
      onConfirm={onConfirm}
      testID={testID}
    />
  );
}

/** A row's name, summary, tag and labels, from the section's per-entity readers. */
function rowProps<T extends SubresourceItem>(props: ManagedSectionProps<T>, item: T) {
  return {
    name: item.name,
    summary: props.summaryOf(item),
    summaryLines: props.summaryLines,
    tag: props.tagOf?.(item),
    editLabel: `Edit ${item.name}`,
    deleteLabel: `${props.removeCopy?.verb ?? "Delete"} ${item.name}`,
    testID: `${props.testIdPrefix}-${item.id}`,
  };
}

/**
 * One titled subresource section — rooms, venues or contacts — that owns its own add / edit / delete:
 * the list of rows, an "Add" action, the edit sheet (supplied by `renderEditor`) and the remove confirm.
 * Presentational rows come from `SubresourceRow`; the editor and the delete hook are passed in per entity.
 */
export function ManagedSection<T extends SubresourceItem>(props: ManagedSectionProps<T>) {
  const { title, items, addLabel, emptyText, internalNote, noun, testIdPrefix } = props;
  const m = useManagedSection<T>(props.remove, noun, props.removeCopy ?? REMOVE_COPY);
  return (
    <>
      <SubresourceSection
        title={title}
        addLabel={addLabel}
        onAdd={() => m.setEditing({ item: null })}
        isEmpty={items.length === 0}
        emptyText={emptyText}
        internalNote={internalNote}
        compact={props.compact}
        testID={`${testIdPrefix}-section`}
      >
        {items.map((item) => (
          <SubresourceRow
            key={item.id}
            {...rowProps(props, item)}
            onEdit={() => m.setEditing({ item })}
            onDelete={() => m.setDeleting(item)}
          />
        ))}
      </SubresourceSection>
      {props.renderEditor({
        open: m.editing !== null,
        item: m.editing?.item ?? null,
        onClose: () => m.setEditing(null),
      })}
      <SubresourceDeleteConfirm {...m.confirm} noun={noun} testID={`${testIdPrefix}-remove`} />
    </>
  );
}
