import { Controller, Get, Header, HttpCode, Post, Req, UseGuards } from "@nestjs/common";
import {
  documentTypeMaxBytes,
  identityDocumentRequest,
  identityOpenRequest,
  uuid,
  type HouseholdIdentity,
  type IdentityDocumentRequest,
  type IdentityDocumentStarted,
  type IdentityOpenRequest,
  type OpenedIdentityDocument,
} from "@ampm/core";
import { IDENTITY_DOCUMENTS } from "@ampm/policy";
import type { Request } from "express";
import { z } from "zod";

import { octetStreamBody, readBoundedBody } from "../../common/bounded-body.js";
import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import type { Access } from "../../common/request-context.js";
import { UploadRoute } from "../../common/upload-slot/upload-route.decorator.js";
import { ZodBody, ZodParams } from "../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../policy/decorators.js";
import { GuestsFeatureGuard } from "../../policy/guests-feature.guard.js";
import type { Principal } from "../../policy/principal.types.js";
import { IdentityDocuments } from "./identity-documents.service.js";
import { IdentityOpenings } from "./identity-openings.service.js";

const householdParam = z.object({ projectId: uuid, householdId: uuid });
const guestParam = z.object({ projectId: uuid, guestId: uuid });
const documentParam = z.object({ projectId: uuid, documentId: uuid });
type HouseholdParam = z.infer<typeof householdParam>;
type GuestParam = z.infer<typeof guestParam>;
type DocumentParam = z.infer<typeof documentParam>;

const PROJECT = { projectParam: "projectId" } as const;
/** Whether a guest is checking in, or the Super Admin has said why, is found out by the services below. */
const READ = { ...PROJECT, checks: ["check_in", "break_glass"] } as const;
const NO_STORE = ["Cache-Control", "no-store"] as const;

/** Enough for a hotel's desk on the day the guests come, and too few to empty the store unnoticed. */
const OPENINGS = {
  name: "identity.open",
  limit: 100,
  windowMs: 60 * 60 * 1000,
  failClosed: true,
} as const;

/**
 * The identity documents of a wedding's guests (AC-10.9, AC-12.10, permission-matrix §5.10 and P-5, D-392), behind the
 * `guests` switch. Nobody reaches a route here by their role alone but the Super Admin; the rest are answered as if it
 * did not exist. No address ever carries anything of a document but its id.
 */
@Controller("projects-admin/weddings/:projectId")
@UseGuards(GuestsFeatureGuard)
export class IdentityDocumentsController {
  constructor(
    private readonly documents: IdentityDocuments,
    private readonly openings: IdentityOpenings,
  ) {}

  @Get("households/:householdId/identity-documents")
  @Header(...NO_STORE)
  @RequirePermission(`${IDENTITY_DOCUMENTS}.read`, READ)
  ofHousehold(
    @ZodParams(householdParam) ref: HouseholdParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<HouseholdIdentity> {
    return this.documents.ofHousehold(principal, access, ref);
  }

  @Post("guests/:guestId/identity-documents")
  @HttpCode(201)
  @RequirePermission(`${IDENTITY_DOCUMENTS}.create`, PROJECT)
  @SelfAudited()
  start(
    @ZodParams(guestParam) ref: GuestParam,
    @ZodBody(identityDocumentRequest) body: IdentityDocumentRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<IdentityDocumentStarted> {
    return this.documents.start(principal, access, ref, body);
  }

  @Post("identity-documents/:documentId/file")
  @HttpCode(201)
  @RequirePermission(`${IDENTITY_DOCUMENTS}.create`, PROJECT)
  @UploadRoute()
  @SelfAudited()
  attach(
    @ZodParams(documentParam) ref: DocumentParam,
    @Req() req: Request,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<IdentityDocumentStarted> {
    return this.documents.attach(principal, access, ref, () =>
      readBoundedBody(req, octetStreamBody(documentTypeMaxBytes("identity"))),
    );
  }

  /** A POST, because each opening is an event of its own. */
  @Post("identity-documents/:documentId/open")
  @HttpCode(200)
  @Header(...NO_STORE)
  @RequirePermission(`${IDENTITY_DOCUMENTS}.read`, READ)
  @RateLimit(OPENINGS)
  @SelfAudited()
  open(
    @ZodParams(documentParam) ref: DocumentParam,
    @ZodBody(identityOpenRequest) body: IdentityOpenRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<OpenedIdentityDocument> {
    return this.openings.open(principal, access, ref, body);
  }
}
