import { useState, type ReactNode } from "react";

import { useUpdateFunctionLogistics, useUpdateFunctionLook } from "@ampm/api-client";
import type { WeddingFunction } from "@ampm/core";
import { Button, Sheet, Stack } from "@ampm/ui";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { FunctionLookFields, LogisticsField } from "./function-fields";
import { draftFromFunction, type FunctionDraft } from "./function-form";

/*
 * The parts of a function that someone may change who may not change the rest of it: Creative its theme and
 * dress code, Hospitality its logistics (permission-matrix §5.6). Each is a button with a sheet of its own,
 * and goes through a route that takes nothing else.
 */

export interface FunctionPartProps {
  readonly projectId: string;
  readonly fn: WeddingFunction;
}

interface PartSheetProps {
  readonly title: string;
  readonly open: boolean;
  readonly onClose: () => void;
  readonly isPending: boolean;
  readonly onSave: () => void;
  readonly children: ReactNode;
  readonly testID: string;
}

function PartSheet({ title, open, onClose, isPending, onSave, children, testID }: PartSheetProps) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <Button fullWidth loading={isPending} onPress={onSave} testID={`${testID}-save`}>
          Save
        </Button>
      }
      testID={testID}
    >
      <Stack gap={4}>{children}</Stack>
    </Sheet>
  );
}

const text = (value: string) => textOrNull(withoutNul(value));
const lookOf = ({ theme, dressCode }: FunctionDraft) => ({
  theme: text(theme),
  dressCode: text(dressCode),
});

/** The way to change how a function looks. */
export function ChangeLook({ projectId, fn }: FunctionPartProps) {
  const [isOpen, setIsOpen] = useState(false);
  const close = (): void => setIsOpen(false);
  const update = useUpdateFunctionLook(projectId, fn.id);
  const change = useSheetChange(close);
  const { draft, patch } = useSheetDraft(isOpen, fn, draftFromFunction);
  const save = (): void => {
    const body = changedEntries(lookOf(draft), lookOf(draftFromFunction(fn)));
    if (update.isPending) return;
    if (Object.keys(body).length === 0) return close();
    change(update, body, () => ({ title: "Its look is saved", tone: "success" }));
  };
  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        onPress={() => setIsOpen(true)}
        testID="function-look-change"
      >
        Change the look
      </Button>
      <PartSheet
        title={`How ${fn.name} looks`}
        open={isOpen}
        onClose={close}
        isPending={update.isPending}
        onSave={save}
        testID="function-look"
      >
        <FunctionLookFields draft={draft} patch={patch} />
      </PartSheet>
    </>
  );
}

/** The way to change the notes on how a function is run. */
export function ChangeLogistics({ projectId, fn }: FunctionPartProps) {
  const [isOpen, setIsOpen] = useState(false);
  const close = (): void => setIsOpen(false);
  const update = useUpdateFunctionLogistics(projectId, fn.id);
  const change = useSheetChange(close);
  const { draft, patch } = useSheetDraft(isOpen, fn, draftFromFunction);
  const save = (): void => {
    const logisticsNotes = text(draft.logistics);
    if (update.isPending) return;
    if (logisticsNotes === fn.logisticsNotes) return close();
    change(update, { logisticsNotes }, () => ({
      title: "The logistics are saved",
      tone: "success",
    }));
  };
  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        onPress={() => setIsOpen(true)}
        testID="function-logistics-change"
      >
        Change the logistics
      </Button>
      <PartSheet
        title={`Logistics of ${fn.name}`}
        open={isOpen}
        onClose={close}
        isPending={update.isPending}
        onSave={save}
        testID="function-logistics-sheet"
      >
        <LogisticsField value={draft.logistics} onChange={(logistics) => patch({ logistics })} />
      </PartSheet>
    </>
  );
}
