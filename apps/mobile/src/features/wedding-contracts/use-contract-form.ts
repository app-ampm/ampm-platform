import { useRouter } from "expo-router";

import {
  useCreateClientContract,
  useCreateSupplierContract,
  useUpdateClientContract,
  useUpdateSupplierContract,
} from "@ampm/api-client";
import type { ContractParty, WeddingContract, WeddingProjectStaffView } from "@ampm/core";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import {
  useBlockedSave,
  useSheetDraft,
  type BlockedSave,
} from "@/features/hotels-admin/use-sheet-form";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { weddingContractHref } from "@/features/weddings/weddings.format";

import {
  checkContract,
  clientBody,
  clientChanges,
  CONTRACT_FIELD_ORDER,
  CONTRACT_LABELS,
  contractOf,
  draftFromContract,
  partyOf,
  supplierBody,
  supplierChanges,
  type ContractDraft,
  type ContractErrors,
  type ContractField,
  type ContractTarget,
} from "./contract-form";
import { useContractChoices, type ContractChoices } from "./use-contract-choices";

export interface ContractSheetProps {
  readonly wedding: WeddingProjectStaffView;
  /** A contract to change, or who to write a new one with; null while the sheet is closed. */
  readonly target: ContractTarget | null;
  readonly onClose: () => void;
}

export interface ContractForm
  extends Pick<BlockedSave<ContractField>, "fieldRef">, ContractChoices {
  readonly party: ContractParty;
  readonly isNew: boolean;
  /** It is signed, so only what it pays for and the notes can change. */
  readonly isSettled: boolean;
  readonly draft: ContractDraft;
  readonly patch: (next: Partial<ContractDraft>) => void;
  /** None until a save has been blocked. */
  readonly errors: Partial<ContractErrors>;
  readonly isPending: boolean;
  readonly submit: () => void;
}

/** Writes a contract and opens its page, where its paper is attached; or saves what changed of one. */
function useSaveContract(
  { wedding, onClose }: ContractSheetProps,
  contract: WeddingContract | null,
) {
  const router = useRouter();
  const projectId = wedding.id;
  const createClient = useCreateClientContract(projectId);
  const createSupplier = useCreateSupplierContract(projectId);
  const updateClient = useUpdateClientContract(projectId, contract?.id ?? "");
  const updateSupplier = useUpdateSupplierContract(projectId, contract?.id ?? "");
  const change = useSheetChange(onClose);
  const written = ({ id, title }: WeddingContract) => {
    router.push(weddingContractHref(projectId, id));
    return { title: `${title} is written down`, tone: "success" } as const;
  };
  const saved = ({ title }: WeddingContract) =>
    ({ title: `${title} is saved`, tone: "success" }) as const;
  const save = (draft: ContractDraft, party: ContractParty): void => {
    if (!contract) {
      return party === "client"
        ? change(createClient, clientBody(draft), written)
        : change(createSupplier, supplierBody(draft, party), written);
    }
    if (party === "client") {
      const body = clientChanges(draft, contract);
      return Object.keys(body).length === 0 ? onClose() : change(updateClient, body, saved);
    }
    const body = supplierChanges(draft, contract, party);
    return Object.keys(body).length === 0 ? onClose() : change(updateSupplier, body, saved);
  };
  const writes = [createClient, createSupplier, updateClient, updateSupplier];
  return { save, isPending: writes.some(({ isPending }) => isPending) };
}

/**
 * The state, the checks and the save of a contract's sheet: an edit sends only what it changed, and one that
 * changed nothing closes the sheet.
 *
 *   const form = useContractForm({ wedding, target, onClose });
 */
export function useContractForm(props: ContractSheetProps): ContractForm {
  const { wedding } = props;
  const isOpen = props.target !== null;
  const target = useLast(props.target) ?? "client";
  const party = partyOf(target);
  const contract = contractOf(target);
  const { save, isPending } = useSaveContract(props, contract);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(
    isOpen,
    target,
    draftFromContract,
  );
  const { blocked, fieldRef } = useBlockedSave(CONTRACT_LABELS, CONTRACT_FIELD_ORDER);
  const choices = useContractChoices(wedding, target, isOpen);
  const check = () => checkContract(draft, party, choices.vendors.length > 0);
  const submit = (): void => {
    if (!isOpen || isPending) return;
    const errors = check();
    setShowErrors(hasErrors(errors));
    if (!blocked(errors)) save(draft, party);
  };
  return {
    party,
    isNew: contract === null,
    isSettled: contract !== null && contract.status !== "draft" && contract.status !== "sent",
    draft,
    patch,
    errors: showErrors ? check() : {},
    ...choices,
    fieldRef,
    isPending,
    submit,
  };
}
