import type { ContractMoveRequest, WeddingContract } from "@ampm/core";

import { isWithSupplier, otherSide } from "./contracts.format";

/* What can be done about where a contract stands (permission-matrix §7, D-324), and what is asked first. */

/** Where a contract is moved to. */
export type ContractMove = ContractMoveRequest["to"];

/** Every move, in the order a page offers them. */
export const CONTRACT_MOVES: readonly ContractMove[] = [
  "signed",
  "sent",
  "active",
  "completed",
  "terminated",
];

/** What each move's button reads. */
export const MOVE_LABEL: Readonly<Record<ContractMove, string>> = {
  signed: "Mark as signed",
  sent: "Mark as sent",
  active: "Mark as under way",
  completed: "Mark as finished",
  terminated: "End it",
};

export interface ContractMoveWords {
  readonly title: string;
  /** What happens, before it is done. */
  readonly description: string;
  readonly confirm: string;
  /** The toast once it is done. */
  readonly done: string;
}

const VENDOR_KEPT = " They can’t be taken off the wedding while it stands.";
const VENDOR_FREE = " With no other signed contract, they can be taken off the wedding again.";

/** What it means for a vendor of the wedding (D-335); nothing for anybody else. */
const ofVendor = (contract: WeddingContract, words: string): string =>
  isWithSupplier(contract) && contract.supplier.optionId !== null ? words : "";

/** What signing it settles, and which step of the hotel's enquiry that marks done. */
function signingWords(contract: WeddingContract): string {
  const isSupplier = isWithSupplier(contract);
  const ofLines =
    isSupplier && contract.lines.length > 0
      ? ", and so are the amounts of the budget lines it pays for"
      : "";
  const ofEnquiry =
    isSupplier && contract.enquiryId
      ? " The “Contract signed” step of the hotel’s enquiry is marked done."
      : "";
  return `Its terms are settled from then on${ofLines}. To change them, you’d end it and write another.${ofEnquiry}${ofVendor(contract, VENDOR_KEPT)}`;
}

/** What ending it leaves, and frees. */
function endingWords(contract: WeddingContract): string {
  const isSupplier = isWithSupplier(contract);
  const ofLines =
    isSupplier && contract.lines.length > 0
      ? " The budget lines it pays for are free for another contract."
      : "";
  const ofEnquiry =
    isSupplier && contract.enquiryId && contract.signedAt
      ? " The “Contract signed” step of the hotel’s enquiry is taken back, unless another contract stands behind it."
      : "";
  return `It stays here as the record, and nothing about it can be changed after this.${ofLines}${ofEnquiry}${contract.signedAt ? ofVendor(contract, VENDOR_FREE) : ""}`;
}

/** The moves that read the same for every contract. */
const FIXED_WORDS: Readonly<Record<"active" | "completed", ContractMoveWords>> = {
  active: {
    title: "Mark it as under way?",
    description: "It says the work it covers has begun.",
    confirm: MOVE_LABEL.active,
    done: "The contract is under way",
  },
  completed: {
    title: "Mark it as finished?",
    description: "It says everything in it is done. Nothing about it can be changed after this.",
    confirm: MOVE_LABEL.completed,
    done: "The contract is finished",
  },
};

/**
 * What is asked before a contract is moved, and said after it.
 *
 * @example
 * contractMoveWords("terminated", contract).title; // "End this contract?"
 */
export function contractMoveWords(to: ContractMove, contract: WeddingContract): ContractMoveWords {
  const confirm = MOVE_LABEL[to];
  switch (to) {
    case "active":
    case "completed":
      return FIXED_WORDS[to];
    case "sent":
      return {
        title: "Mark it as sent?",
        description: `It says ${otherSide(contract)} has it to sign. Nothing is sent to them from here.`,
        confirm,
        done: "The contract is marked as sent",
      };
    case "signed":
      return {
        title: "Mark it as signed?",
        description: signingWords(contract),
        confirm,
        done: "The contract is signed",
      };
    case "terminated":
      return {
        title: "End this contract?",
        description: endingWords(contract),
        confirm,
        done: "The contract is ended",
      };
  }
}
