import { Controller, Get, HttpCode, Patch, Post } from "@nestjs/common";
import {
  legalDocumentDraftRequest,
  legalDocumentKindParam,
  legalDocumentUpdateRequest,
  uuid,
  type LegalDocumentAdminList,
  type LegalDocumentAdminView,
  type LegalDocumentDraftRequest,
  type LegalDocumentKindParam,
  type LegalDocumentUpdateRequest,
  type PublicLegalDocument,
} from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../../common/rate-limit/rate-limit.decorator.js";
import { ZodBody, ZodParams } from "../../../common/zod.js";
import {
  CurrentPrincipal,
  Public,
  RequirePermission,
  SelfAudited,
} from "../../../policy/decorators.js";
import { type Principal, staffId } from "../../../policy/principal.types.js";
import { LegalDocumentsService } from "./legal-documents.service.js";

const idParam = z.object({ id: uuid });
type IdParam = z.infer<typeof idParam>;

/**
 * The legal texts in the admin console (D-242), under the configuration permission (permission-matrix
 * §5.1), like the `legal.versions` they set: the Super Admin drafts, changes and publishes; Finance
 * reads. Every write self-audits.
 */
@Controller("admin/legal-documents")
export class LegalDocumentsController {
  constructor(private readonly documents: LegalDocumentsService) {}

  @Get()
  @RequirePermission("admin.configurations.read")
  list(): Promise<LegalDocumentAdminList> {
    return this.documents.list();
  }

  @Post()
  @RequirePermission("admin.configurations.create")
  @HttpCode(201)
  @SelfAudited()
  create(
    @ZodBody(legalDocumentDraftRequest) body: LegalDocumentDraftRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<LegalDocumentAdminView> {
    return this.documents.createDraft(body, staffId(principal));
  }

  @Patch(":id")
  @RequirePermission("admin.configurations.update")
  @SelfAudited()
  update(
    @ZodParams(idParam) params: IdParam,
    @ZodBody(legalDocumentUpdateRequest) body: LegalDocumentUpdateRequest,
  ): Promise<LegalDocumentAdminView> {
    return this.documents.updateDraft(params.id, body);
  }

  @Post(":id/publish")
  @RequirePermission("admin.configurations.update")
  @HttpCode(200)
  @SelfAudited()
  publish(
    @ZodParams(idParam) params: IdParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<LegalDocumentAdminView> {
    return this.documents.publish(params.id, staffId(principal));
  }
}

/** The version in force of each legal text, for the public site (D-242); 404 until one is published. */
@Controller("legal/public")
export class PublicLegalDocumentsController {
  constructor(private readonly documents: LegalDocumentsService) {}

  @Get(":kind")
  @Public()
  @RateLimit({ name: "legal.public_document", limit: 120, windowMs: 60_000, failClosed: false })
  read(
    @ZodParams(legalDocumentKindParam) params: LegalDocumentKindParam,
  ): Promise<PublicLegalDocument> {
    return this.documents.publicDocument(params.kind);
  }
}
