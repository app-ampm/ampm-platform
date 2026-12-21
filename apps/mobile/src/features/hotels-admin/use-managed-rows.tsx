import { useState, type ReactNode } from "react";

import { AppError } from "@ampm/core";
import { ConfirmSheet, useToast } from "@ampm/ui";

/** What a managed row needs: a stable id and a name. */
interface ManagedRow {
  readonly id: string;
  readonly name: string;
}

/**
 * A removal by the row's id: a contact's soft delete (useDeleteContact), or a room's or venue's Retire
 * (useRetireHotelRow, D-200), refused while live rate cards price it.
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
  readonly description: string;
}

/** The refusal's first detail (a Retire's count of the rate items that price the row), else none. */
function refusalDetail(error: Error): string | undefined {
  return error instanceof AppError ? error.details?.[0]?.message : undefined;
}

export interface ManagedRowsOptions<T extends ManagedRow> {
  /** The singular noun of a failed removal: "room", "contact". */
  readonly noun: string;
  readonly testIdPrefix: string;
  readonly remove: RemoveAction;
  readonly copy: RemoveCopy;
  readonly renderEditor: (args: {
    readonly open: boolean;
    readonly item: T | null;
    readonly onClose: () => void;
  }) => ReactNode;
}

export interface ManagedRows<T extends ManagedRow> {
  readonly add: () => void;
  readonly edit: (item: T) => void;
  /** Asks before removing. */
  readonly remove: (item: T) => void;
  /** The editor and the confirm; render them once, beside the rows. */
  readonly sheets: ReactNode;
}

/**
 * Add, edit and remove for one of a hotel's lists (rooms, venues, contacts): which row is being edited,
 * which is about to go, and the sheets for both. The list itself is the caller's.
 *
 *   const rooms = useManagedRows<RoomCategoryView>({ noun: "room", testIdPrefix: "room", remove, copy,
 *     renderEditor: ({ open, item, onClose }) => <RoomEditSheet … /> });
 */
export function useManagedRows<T extends ManagedRow>({
  noun,
  testIdPrefix,
  remove,
  copy,
  renderEditor,
}: ManagedRowsOptions<T>): ManagedRows<T> {
  const toast = useToast();
  const [editing, setEditing] = useState<{ readonly item: T | null } | null>(null);
  const [removing, setRemoving] = useState<T | null>(null);
  const confirm = (): void => {
    if (!removing || remove.isPending) return;
    const { id, name } = removing;
    remove.mutate(id, {
      onSuccess: () => {
        toast.show({ title: `${name} ${copy.done}`, tone: "success" });
        setRemoving(null);
      },
      onError: (error) =>
        toast.show({
          title: `Could not ${copy.verb.toLowerCase()} the ${noun}`,
          description: refusalDetail(error),
          tone: "danger",
        }),
    });
  };
  return {
    add: () => setEditing({ item: null }),
    edit: (item) => setEditing({ item }),
    remove: setRemoving,
    sheets: (
      <>
        {renderEditor({
          open: editing !== null,
          item: editing?.item ?? null,
          onClose: () => setEditing(null),
        })}
        <ConfirmSheet
          open={removing !== null}
          onClose={() => setRemoving(null)}
          title={`${copy.verb} ${removing?.name ?? noun}?`}
          description={copy.description}
          confirmLabel={copy.verb}
          destructive
          loading={remove.isPending}
          onConfirm={confirm}
          testID={`${testIdPrefix}-remove`}
        />
      </>
    ),
  };
}
