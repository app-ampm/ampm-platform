import { Controller, Get, HttpCode, Post } from "@nestjs/common";
import {
  documentsAdminQuery,
  uuid,
  type DocumentAccessLinkView,
  type DocumentAdminDetail,
  type DocumentAdminList,
  type DocumentsAdminQuery,
} from "@ampm/core";
import { z } from "zod";

import { ZodParams, ZodQuery } from "../../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../../policy/decorators.js";
import { type Principal, staffId } from "../../../policy/principal.types.js";
import { DocumentsAdminService } from "./documents-admin.service.js";

const idParam = z.object({ id: uuid });
type IdParam = z.infer<typeof idParam>;
const linkParams = z.object({ id: uuid, linkId: uuid });
type LinkParams = z.infer<typeof linkParams>;

/**
 * TW-44 documents (D-238), Super Admin only: the list reads every file with its access links, and only
 * the Super Admin reads links (permission-matrix §5.14, "Expiring access links": SA CRUD, everyone else
 * create only). Revoking is the link's update.
 */
@Controller("documents-admin/documents")
export class DocumentsAdminController {
  constructor(private readonly documents: DocumentsAdminService) {}

  @Get()
  @RequirePermission("documents.expiring_access_links.read")
  list(@ZodQuery(documentsAdminQuery) query: DocumentsAdminQuery): Promise<DocumentAdminList> {
    return this.documents.list(query);
  }

  @Get(":id")
  @RequirePermission("documents.expiring_access_links.read")
  detail(@ZodParams(idParam) params: IdParam): Promise<DocumentAdminDetail> {
    return this.documents.detail(params.id);
  }

  @Post(":id/links/:linkId/revoke")
  @RequirePermission("documents.expiring_access_links.update")
  @HttpCode(200)
  @SelfAudited()
  revokeLink(
    @ZodParams(linkParams) params: LinkParams,
    @CurrentPrincipal() principal: Principal,
  ): Promise<DocumentAccessLinkView> {
    return this.documents.revokeLink(params.id, params.linkId, staffId(principal));
  }
}
