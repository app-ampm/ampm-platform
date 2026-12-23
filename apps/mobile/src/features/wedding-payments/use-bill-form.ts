import { useRouter } from "expo-router";

import { useAddBill, useUpdateBill } from "@ampm/api-client";
import {
  indiaDay,
  type BudgetSide,
  type WeddingBill,
  type WeddingBillList,
  type WeddingProjectStaffView,
} from "@ampm/core";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import {
  useBlockedSave,
  useSheetDraft,
  type BlockedSave,
} from "@/features/hotels-admin/use-sheet-form";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { weddingBillHref } from "@/features/weddings/weddings.format";

import {
  BILL_FIELD_ORDER,
  BILL_LABELS,
  billBody,
  billChanges,
  billOf,
  checkBill,
  draftFromBill,
  sideOf,
  type BillDraft,
  type BillField,
  type BillTarget,
} from "./bill-form";
import { useBillChoices, type BillChoices } from "./use-bill-choices";

export interface BillSheetProps {
  readonly wedding: WeddingProjectStaffView;
  /** A bill to change, or who a new one is from; null while the sheet is closed. */
  readonly target: BillTarget | null;
  readonly onClose: () => void;
}

export interface BillForm extends BillChoices, Pick<BlockedSave<BillField>, "fieldRef"> {
  readonly side: BudgetSide;
  readonly isNew: boolean;
  /** Some of it is paid, so what is printed on it stands. */
  readonly isSettled: boolean;
  readonly draft: BillDraft;
  readonly patch: (next: Partial<BillDraft>) => void;
  /** None until a save has been blocked. */
  readonly errors: Partial<Record<BillField, string | undefined>>;
  readonly isPending: boolean;
  readonly submit: () => void;
}

/** The bill that was just written down, among all that the answer holds. */
const written = ({ items }: WeddingBillList, number: string): WeddingBill | undefined =>
  items.find((bill) => bill.number === number && bill.status !== "cancelled");

/** Writes a bill down and opens its page, where its file is attached; or saves what changed of one. */
function useSaveBill({ wedding, onClose }: BillSheetProps, bill: WeddingBill | null) {
  const router = useRouter();
  const add = useAddBill(wedding.id);
  const update = useUpdateBill(wedding.id, bill?.id ?? "");
  const change = useSheetChange(onClose);
  const save = (draft: BillDraft, side: BudgetSide): void => {
    if (bill) {
      const body = billChanges(draft, bill);
      if (Object.keys(body).length === 0) return onClose();
      return change(update, body, () => ({ title: "The invoice is saved", tone: "success" }));
    }
    const body = billBody(draft, side);
    change(add, body, (answer) => {
      const made = written(answer, body.number);
      if (made) router.push(weddingBillHref(wedding.id, made.id));
      return { title: "The invoice is written down", tone: "success" };
    });
  };
  return { save, isPending: add.isPending || update.isPending };
}

/**
 * The state, the checks and the save of a bill's sheet: an edit sends only what it changed, and one that changed
 * nothing closes the sheet.
 *
 *   const form = useBillForm({ wedding, target, onClose });
 */
export function useBillForm(props: BillSheetProps): BillForm {
  const isOpen = props.target !== null;
  const target = useLast(props.target) ?? "vendor";
  const side = sideOf(target);
  const bill = billOf(target);
  const { save, isPending } = useSaveBill(props, bill);
  const sheet = useSheetDraft(isOpen, target, draftFromBill);
  const { draft, patch, showErrors, setShowErrors } = sheet;
  const { blocked, fieldRef } = useBlockedSave(BILL_LABELS, BILL_FIELD_ORDER);
  const choices = useBillChoices(props.wedding, target, isOpen);
  const check = () => checkBill(draft, side, indiaDay(new Date()), choices.vendors.length > 0);
  const submit = (): void => {
    if (!isOpen || isPending) return;
    const errors = check();
    setShowErrors(hasErrors(errors));
    if (!blocked(errors)) save(draft, side);
  };
  return {
    side,
    isNew: bill === null,
    isSettled: bill !== null && bill.status !== "issued",
    draft,
    patch,
    errors: showErrors ? check() : {},
    ...choices,
    fieldRef,
    isPending,
    submit,
  };
}
