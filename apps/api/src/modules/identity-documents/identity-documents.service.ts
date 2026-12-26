import { Injectable } from "@nestjs/common";
import {
  errors,
  IDENTITY_ERRORS,
  indiaDay,
  type HouseholdIdentity,
  type IdentityDocumentRequest,
  type IdentityDocumentStarted,
} from "@ampm/core";
import { can, IDENTITY_DOCUMENTS, identityWay } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { GuestAudit } from "../guests/guest-audit.service.js";
import { GuestSettingsRepository } from "../guests/guest-settings.repository.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { IdentityCheckIns } from "./identity-check-ins.service.js";
import { IdentityDocumentsRepository } from "./identity-documents.repository.js";
import { IdentityFiles } from "./identity-files.service.js";
import { identityView } from "./identity-documents.view.js";

interface HouseholdRef {
  readonly projectId: string;
  readonly householdId: string;
}

interface GuestRef {
  readonly projectId: string;
  readonly guestId: string;
}

export interface IdentityDocumentRef {
  readonly projectId: string;
  readonly documentId: string;
}

/**
 * The identity documents of a wedding's guests, as the few of the team who may open one work with them (AC-10.9, P-5,
 * D-392): that they are there, and adding one for a guest who gave theirs to AMPM by hand. Opening one is
 * `IdentityOpenings`; what is said here of one never says what is in it.
 */
@Injectable()
export class IdentityDocuments {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly settings: GuestSettingsRepository,
    private readonly repo: IdentityDocumentsRepository,
    private readonly checkIns: IdentityCheckIns,
    private readonly files: IdentityFiles,
    private readonly audit: GuestAudit,
  ) {}

  /** Those of one household that the reader could open today. */
  async ofHousehold(
    principal: Principal,
    access: Access,
    { projectId, householdId }: HouseholdRef,
  ): Promise<HouseholdIdentity> {
    const { status } = await this.records.require(principal, access, projectId);
    const [rows, isAsked] = await Promise.all([
      this.repo.ofHousehold(projectId, householdId),
      this.settings.asksIdentity(projectId),
    ]);
    if (!rows) throw errors.notFound();
    const reader = toPolicyPrincipal(principal);
    const here = await this.checkIns.today(projectId, rows);
    const items = rows.flatMap((row) => {
      const way = identityWay(reader, { projectId, isCheckingIn: here.has(row.guestId) });
      return way ? [identityView(row, way)] : [];
    });
    const mayAdd = can(reader, `${IDENTITY_DOCUMENTS}.create`, { projectId });
    return { isAsked, canAdd: isAsked && status !== "closed" && mayAdd, items };
  }

  /** Writes down what a guest gave the team; its file follows (`attach`). */
  async start(
    principal: Principal,
    access: Access,
    { projectId, guestId }: GuestRef,
    said: IdentityDocumentRequest,
  ): Promise<IdentityDocumentStarted> {
    await this.records.requireOpen(principal, access, projectId);
    await this.requireAsked(projectId);
    requireInDate(said);
    return this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      if (!(await this.repo.hasGuest(projectId, guestId, tx))) throw errors.notFound();
      const sender = { collectedBy: staffId(principal), consentNotice: null };
      const id = await this.repo.expect({ projectId, guestId }, said, sender, tx);
      const after = { guestId, kind: said.kind, sentBy: "team" };
      const of = { entityType: "identity_document", entityId: id, projectId } as const;
      await this.audit.record({ action: "create", ...of, after }, tx);
      return { id };
    });
  }

  /** Its picture or page. `readFile` reads the upload, once there is something it belongs to. */
  async attach(
    principal: Principal,
    access: Access,
    ref: IdentityDocumentRef,
    readFile: () => Promise<Buffer>,
  ): Promise<IdentityDocumentStarted> {
    await this.records.requireOpen(principal, access, ref.projectId);
    await this.requireAsked(ref.projectId);
    const waiting = await this.repo.waiting(ref.projectId, ref.documentId);
    if (!waiting) throw errors.notFound();
    await this.files.receive({ ...ref, ...waiting }, await readFile(), staffId(principal));
    return { id: ref.documentId };
  }

  private async requireAsked(projectId: string): Promise<void> {
    if (await this.settings.asksIdentity(projectId)) return;
    throw errors.conflict("This wedding does not ask its guests for an identity document");
  }
}

/** One that has run out proves nothing at a hotel, and is not worth keeping. */
function requireInDate({ expiresOn }: IdentityDocumentRequest): void {
  if (expiresOn === null || expiresOn >= indiaDay(new Date())) return;
  throw errors.validation([{ path: "expiresOn", message: IDENTITY_ERRORS.expired }]);
}
