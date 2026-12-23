import { Injectable } from "@nestjs/common";
import {
  CONTRACT_DAYS_MESSAGE,
  errors,
  MAX_WEDDING_CONTRACTS,
  type ClientContractCreateRequest,
  type ContractParty,
  type SupplierContractCreateRequest,
} from "@ampm/core";
import { budgetReach, contractReach, type ContractAction } from "@ampm/policy";

import { changesOf, isChanged } from "../../../common/changes.js";
import { moneyToDecimalString } from "../../../common/money.js";
import type { Access } from "../../../common/request-context.js";
import { AuditService, type AuditInput } from "../../../policy/audit.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../../policy/principal.types.js";
import { BookingContracts } from "../../consultancy/booking-contracts.service.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { BudgetWrites, type HeldBudget } from "../budget-writes.service.js";
import { ContractLines } from "./contract-lines.service.js";
import {
  ContractsRepository,
  type ContractData,
  type ContractRow,
} from "./contracts.repository.js";
import { asStored, supplierColumns, toStored, type TermsChange } from "./contracts.view.js";

/** One contract of one wedding, among the kinds a route is about. */
export interface ContractAt {
  readonly projectId: string;
  readonly contractId: string;
  readonly among: readonly ContractParty[];
}

/** What both sides signed: none of it changes afterwards. */
const TERMS = ["title", "amount", "startDate", "endDate", "hotelId", "vendorName"] as const;

const SETTLED =
  "This contract is signed, so its terms are settled. End it and write another to change them.";
const OVER = "This contract is over, so it stays as it is";

/**
 * A wedding's contracts as the team keeps them (D-324, permission-matrix §5.7): the client's, the hotels' and
 * the vendors', each read and changed only by the roles that kind belongs to. Moving one on is `ContractMoves`.
 */
@Injectable()
export class ContractsService {
  constructor(
    private readonly records: WeddingRecords,
    private readonly writes: BudgetWrites,
    private readonly contracts: ContractsRepository,
    private readonly lines: ContractLines,
    private readonly bookings: BookingContracts,
    private readonly audit: AuditService,
  ) {}

  async list(
    principal: Principal,
    access: Access,
    projectId: string,
    among: readonly ContractParty[],
  ): Promise<ContractRow[]> {
    await this.records.require(principal, access, projectId);
    return this.contracts.list(projectId, reached(principal, "read", projectId, among));
  }

  /** One the caller may do this with, as it stands; the 404 of one that is not there otherwise. */
  async require(
    principal: Principal,
    action: ContractAction,
    { projectId, contractId, among }: ContractAt,
    tx?: HeldBudget["tx"],
  ): Promise<ContractRow> {
    const parties = reached(principal, action, projectId, among);
    const row = await this.contracts.find(projectId, contractId, parties, tx);
    if (!row) throw errors.notFound();
    return row;
  }

  createForClient(
    principal: Principal,
    access: Access,
    projectId: string,
    request: ClientContractCreateRequest,
  ): Promise<ContractRow> {
    const amount = moneyToDecimalString(request.amount);
    const data = { ...request, amount, hotelId: null, vendorName: null };
    return this.writes.on(principal, access, projectId, (held) =>
      this.add(held, principal, "client", data),
    );
  }

  createForSupplier(
    principal: Principal,
    access: Access,
    projectId: string,
    { supplier, cost, lineIds, ...terms }: SupplierContractCreateRequest,
  ): Promise<ContractRow> {
    const { party } = supplier;
    if (!reached(principal, "create", projectId, [party]).includes(party)) {
      throw errors.forbidden("You can only write contracts with the side you look after");
    }
    const data = { ...terms, amount: moneyToDecimalString(cost), ...supplierColumns(supplier) };
    return this.writes.on(principal, access, projectId, async (held) => {
      if (supplier.party === "hotel") await this.assertHotel(held, supplier.hotelId);
      const row = await this.add(held, principal, party, data);
      if (lineIds.length === 0) return row;
      await this.cover(held, row, lineIds, principal);
      return this.again(held, row);
    });
  }

  update(
    principal: Principal,
    access: Access,
    at: ContractAt,
    { lineIds, ...change }: TermsChange & { readonly lineIds?: readonly string[] | undefined },
  ): Promise<ContractRow> {
    return this.writes.on(principal, access, at.projectId, async (held) => {
      const row = await this.require(principal, "update", at, held.tx);
      if (row.status === "completed" || row.status === "terminated") throw errors.conflict(OVER);
      if (change.supplier && change.supplier.party !== row.partyType) {
        throw errors.conflict("A contract stays with the side it was written for");
      }
      const stored = asStored(row);
      const { before, after } = changesOf<Partial<ContractData>>(stored, toStored(change));
      assertUnsettled(row, after);
      assertDays({ ...stored, ...after });
      if (after.hotelId) await this.assertHotel(held, after.hotelId);
      if (isChanged({ before, after })) {
        const enquiry = after.hotelId ? await this.enquiryOf(held, after.hotelId) : {};
        await this.contracts.update(row.id, { ...after, ...enquiry }, staffId(principal), held.tx);
        await this.record(held, { action: "update", entityId: row.id, before, after });
      }
      if (lineIds) await this.cover(held, row, lineIds, principal);
      return this.again(held, row);
    });
  }

  /** Every change of a contract is audited, with its wedding (permission-matrix §9). */
  async record(
    { projectId, tx }: HeldBudget,
    event: Omit<AuditInput, "entityType" | "projectId">,
  ): Promise<void> {
    await this.audit.record({ entityType: "contract", projectId, ...event }, tx);
  }

  /** The contract as the change left it. */
  async again(
    { projectId, tx }: HeldBudget,
    { id, partyType }: Pick<ContractRow, "id" | "partyType">,
  ): Promise<ContractRow> {
    const row = await this.contracts.find(projectId, id, [partyType], tx);
    if (!row) throw errors.notFound();
    return row;
  }

  private async add(
    held: HeldBudget,
    principal: Principal,
    partyType: ContractParty,
    data: ContractData,
  ): Promise<ContractRow> {
    const { projectId, tx } = held;
    if ((await this.contracts.count(projectId, tx)) >= MAX_WEDDING_CONTRACTS) {
      throw errors.conflict(`A wedding holds ${MAX_WEDDING_CONTRACTS} contracts at most`);
    }
    const { hotelEnquiryId } = await this.enquiryOf(held, data.hotelId);
    const contract = { ...data, projectId, partyType, hotelEnquiryId };
    const id = await this.contracts.create(contract, staffId(principal), tx);
    await this.record(held, { action: "create", entityId: id, after: { partyType, ...data } });
    return this.again(held, { id, partyType });
  }

  private cover(
    held: HeldBudget,
    row: ContractRow,
    lineIds: readonly string[],
    principal: Principal,
  ): Promise<void> {
    const readable = budgetReach(toPolicyPrincipal(principal), "read", held.projectId);
    return this.lines.cover(held, row, lineIds, { readable, actorId: staffId(principal) });
  }

  /** The enquiry a contract with this hotel is about, as the contract keeps it; none for any other. */
  private async enquiryOf({ projectId, tx }: HeldBudget, hotelId: string | null) {
    const enquiry = hotelId ? await this.bookings.enquiryWith(projectId, hotelId, tx) : null;
    return { hotelEnquiryId: enquiry };
  }

  private async assertHotel({ projectId, tx }: HeldBudget, hotelId: string): Promise<void> {
    if (await this.records.hasHotel(projectId, hotelId, tx)) return;
    const message = "Choose one of this wedding’s hotels";
    throw errors.validation([{ path: "supplier.hotelId", message }]);
  }
}

/** Those of these kinds the person may do this with. */
function reached(
  principal: Principal,
  action: ContractAction,
  projectId: string,
  among: readonly ContractParty[],
): readonly ContractParty[] {
  const parties = contractReach(toPolicyPrincipal(principal), action, projectId);
  return parties.filter((party) => among.includes(party));
}

function assertUnsettled({ status }: ContractRow, change: Partial<ContractData>): void {
  if (status === "draft" || status === "sent") return;
  if (TERMS.some((term) => change[term] !== undefined)) throw errors.conflict(SETTLED);
}

function assertDays({ startDate, endDate }: Pick<ContractData, "startDate" | "endDate">): void {
  if (startDate === null || endDate === null || endDate >= startDate) return;
  throw errors.validation([{ path: "endDate", message: CONTRACT_DAYS_MESSAGE }]);
}
