import { Injectable } from "@nestjs/common";
import {
  errors,
  type ServiceAgreementCreateRequest,
  type ServiceAgreementListQuery,
  type ServiceAgreementStaffPage,
  type ServiceAgreementStaffView,
  type ServiceAgreementStatus,
  type ServiceAgreementTransitionRequest,
  type ServiceAgreementUpdateRequest,
} from "@ampm/core";

import { EnquiryLookupService } from "../../consultancy/enquiry-lookup.service.js";
import { WeddingAbout } from "../../projects/wedding-about.service.js";
import type { Access } from "../../../common/request-context.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { AuditService } from "../../../policy/audit.service.js";
import { type Principal, staffId } from "../../../policy/principal.types.js";
import { PrincipalService } from "../../../policy/principal.service.js";
import { AgreementNotices } from "./agreement-notices.js";
import { agreementReach, reachedCategory } from "./agreement-reach.js";
import { buildTermsPatch, termsAuditImage } from "./agreement-terms.js";
import { moneyToDecimal } from "./service-agreements.money.js";
import {
  type AgreementRow,
  type AgreementStatusPatch,
  ServiceAgreementsRepository,
} from "./service-agreements.repository.js";
import { toAgreementStaffView } from "./service-agreements.view.js";
import {
  agreementAffectsEntitlement,
  isAgreementTransitionAllowed,
  isStaffStatusMove,
  isTerminalAgreement,
  STAFF_ACCEPT_REFUSAL,
} from "./service-agreement-status.js";

/**
 * The commercial workspace for paid-service agreements (feature 10.2, GP-5). Reads/writes are keyed on
 * `crm.service_agreements.*` and scoped through `@CurrentAccess` (agreementReach). The status machine is
 * hand-rolled (service-agreement-status.ts) since §7 has no agreement rows; every move audits in its
 * transaction, and a move into or out of `active` busts the account's entitlement cache so the next
 * request recomputes `hotel_assistance`. `applyTransition` / `accept` are the shared engine the client accept
 * (sent → accepted) reuses; `hasActiveForEnquiry` answers the consultancy AC-05.7 gate.
 */
@Injectable()
export class ServiceAgreementsService {
  constructor(
    private readonly agreements: ServiceAgreementsRepository,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly principals: PrincipalService,
    private readonly enquiryLookup: EnquiryLookupService,
    private readonly notices: AgreementNotices,
    private readonly weddings: WeddingAbout,
  ) {}

  async list(
    principal: Principal,
    access: Access,
    query: ServiceAgreementListQuery,
  ): Promise<ServiceAgreementStaffPage> {
    const { rows, nextCursor } = await this.agreements.listStaff(
      agreementReach(principal, access),
      query,
    );
    return { items: rows.map(toAgreementStaffView), nextCursor };
  }

  async get(principal: Principal, access: Access, id: string): Promise<ServiceAgreementStaffView> {
    return toAgreementStaffView(await this.requireInScope(id, principal, access));
  }

  async create(
    principal: Principal,
    access: Access,
    request: ServiceAgreementCreateRequest,
  ): Promise<ServiceAgreementStaffView> {
    const actorId = staffId(principal);
    // The service_type must exist and be active; a bad id is a validation error, not a dangling FK. One
    // outside a limited grant (a design service, for the Hotel team) answers as one that doesn't exist.
    const category = await this.agreements.serviceTypeCategory(request.serviceTypeId);
    const reached = reachedCategory(access);
    if (!category || (reached && category !== reached)) {
      throw errors.validation([
        { path: "serviceTypeId", message: "Unknown or inactive service type" },
      ]);
    }
    const projectId = await this.weddingOfNew(request, category);
    return toAgreementStaffView(await this.insertAgreement(request, projectId, actorId));
  }

  /** Insert the draft and its audit row in one transaction (the referential checks have already run). */
  private async insertAgreement(
    request: ServiceAgreementCreateRequest,
    projectId: string | null,
    actorId: string,
  ): Promise<AgreementRow> {
    return this.prisma.$transaction(async (tx) => {
      const created = await this.agreements.create(
        {
          accountId: request.accountId,
          projectId,
          serviceTypeId: request.serviceTypeId,
          hotelEnquiryId: request.hotelEnquiryId,
          scopeText: request.scopeText,
          feeAmount: moneyToDecimal(request.fee),
          feeStructure: request.feeStructure,
          currency: request.fee.currency,
          termsVersion: request.termsVersion,
        },
        actorId,
        tx,
      );
      await this.audit.record(
        {
          action: "create",
          entityType: "service_agreement",
          entityId: created.id,
          projectId: created.projectId ?? undefined,
          after: {
            accountId: created.accountId,
            status: created.status,
            serviceTypeId: created.serviceTypeId,
          },
          maskImages: false,
        },
        tx,
      );
      return created;
    });
  }

  /**
   * Create-time referential checks (api.md: never trust a client-supplied identifier for ownership —
   * look it up and compare). The account must exist, so a bad id is a validation error, not a dangling
   * FK (a 500). A `hotel_enquiry_id` is an FK-less plain column (schema §ServiceAgreement), so it is
   * validated here rather than by the database: only a hotel-assistance agreement may carry one, the
   * enquiry must resolve (through the consultancy lookup service, never its tables), and it must belong
   * to the same account. A mismatch left unchecked would let the AC-05.7 gate — keyed on the enquiry —
   * advance another account's enquiry on this agreement, and would leak that enquiry id into this
   * account's CLIENT view. A hotel-assistance agreement with no enquiry stays valid: an active one
   * grants `hotel_assistance` on its own (feature 10.2 e2e, entitlement wiring).
   *
   * Answers the wedding the agreement is for (D-347): its enquiry's, even when that is none, and without an
   * enquiry the client's only one that is not finished.
   */
  private async weddingOfNew(
    request: ServiceAgreementCreateRequest,
    category: string,
  ): Promise<string | null> {
    if (!(await this.agreements.accountExists(request.accountId))) {
      throw errors.validation([{ path: "accountId", message: "Unknown account" }]);
    }
    if (request.hotelEnquiryId === null) return this.weddings.joinedBy(request.accountId);
    if (category !== "hotel_assistance") {
      throw errors.validation([
        {
          path: "hotelEnquiryId",
          message: "Only a hotel-assistance agreement can reference an enquiry",
        },
      ]);
    }
    const enquiry = await this.enquiryLookup.ownerOf(request.hotelEnquiryId);
    if (enquiry === null) {
      throw errors.validation([{ path: "hotelEnquiryId", message: "Unknown enquiry" }]);
    }
    if (enquiry.accountId !== request.accountId) {
      throw errors.validation([
        { path: "hotelEnquiryId", message: "The enquiry belongs to a different account" },
      ]);
    }
    return enquiry.projectId;
  }

  async updateTerms(
    principal: Principal,
    access: Access,
    id: string,
    request: ServiceAgreementUpdateRequest,
  ): Promise<ServiceAgreementStaffView> {
    const current = await this.requireInScope(id, principal, access);
    // Immutable once shared (data.md): terms may be edited only while the agreement is still a draft.
    if (current.status !== "draft") {
      throw errors.conflict("Only a draft agreement's terms can be edited");
    }
    const patch = buildTermsPatch(request);
    const actorId = staffId(principal);
    await this.prisma.$transaction(async (tx) => {
      await this.agreements.updateTerms(id, patch, actorId, tx);
      await this.audit.record(
        {
          action: "update",
          entityType: "service_agreement",
          entityId: id,
          ...termsAuditImage(current, patch),
          maskImages: false,
        },
        tx,
      );
    });
    return toAgreementStaffView(await this.requireInScope(id, principal, access));
  }

  async transition(
    principal: Principal,
    access: Access,
    id: string,
    request: ServiceAgreementTransitionRequest,
  ): Promise<ServiceAgreementStaffView> {
    const current = await this.requireInScope(id, principal, access);
    // Accepting is the client's move; a signature made outside the app comes with its signed copy.
    if (!isStaffStatusMove(request.status)) throw errors.conflict(STAFF_ACCEPT_REFUSAL);
    await this.applyTransition(current, request.status, staffId(principal), null);
    if (request.status === "sent") await this.notices.sent(current);
    return toAgreementStaffView(await this.requireInScope(id, principal, access));
  }

  /** The AC-05.7 gate (read by the consultancy module through this service, not its tables). */
  async hasActiveForEnquiry(enquiryId: string): Promise<boolean> {
    return this.agreements.hasActiveForEnquiry(enquiryId);
  }

  /** The client accept (sent → accepted): the client service scopes to the account, then calls this. AMPM
   *  is told, since the service starts only once someone activates the agreement (D-265). */
  async accept(current: AgreementRow, clientUserId: string): Promise<void> {
    if (current.status !== "sent") {
      throw errors.conflict(`A ${current.status} agreement cannot be accepted`);
    }
    await this.applyTransition(current, "accepted", clientUserId, clientUserId);
    await this.notices.accepted(current);
  }

  private async applyTransition(
    current: AgreementRow,
    to: ServiceAgreementStatus,
    actorId: string,
    acceptedByUserId: string | null,
  ): Promise<void> {
    if (isTerminalAgreement(current.status)) {
      throw errors.conflict(`A ${current.status} agreement is read-only`);
    }
    if (!isAgreementTransitionAllowed(current.status, to)) {
      throw errors.conflict(`An agreement cannot move from ${current.status} to ${to}`);
    }
    const patch: AgreementStatusPatch =
      to === "accepted" ? { status: to, acceptedAt: new Date(), acceptedByUserId } : { status: to };
    await this.prisma.$transaction(async (tx) => {
      const changed = await this.agreements.updateStatus(
        current.id,
        current.status,
        patch,
        actorId,
        tx,
      );
      if (changed === 0) {
        // The row moved under us (a concurrent transition); fail cleanly rather than overwrite.
        throw errors.conflict(
          "The agreement changed while you were working on it; reload and try again",
        );
      }
      await this.audit.record(
        {
          action: "update",
          entityType: "service_agreement",
          entityId: current.id,
          before: { status: current.status },
          after: { status: to },
          maskImages: false,
        },
        tx,
      );
    });
    if (agreementAffectsEntitlement(current.status, to)) {
      await this.refreshEntitlements(current.accountId);
    }
  }

  /** After a move into/out of `active`: recompute each account client user's entitlements (bust cache). */
  private async refreshEntitlements(accountId: string): Promise<void> {
    const userIds = await this.agreements.accountClientUserIds(accountId);
    for (const userId of userIds) this.principals.invalidateEntitlements(userId);
  }

  private async requireInScope(
    id: string,
    principal: Principal,
    access: Access,
  ): Promise<AgreementRow> {
    const row = await this.agreements.findByIdInScope(id, agreementReach(principal, access));
    if (!row) throw errors.notFound();
    return row;
  }
}
