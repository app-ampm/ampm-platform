import { Controller, Get, HttpCode, Patch, Post, Req, UseGuards } from "@nestjs/common";
import {
  clientContractCreateRequest,
  clientContractUpdateRequest,
  contractMoveRequest,
  MAX_DOCUMENT_UPLOAD_BYTES,
  uuid,
  type ClientContract,
  type ClientContractCreateRequest,
  type ClientContractList,
  type ClientContractUpdateRequest,
  type ContractMoveRequest,
  type ContractParty,
  type DocumentLinkView,
} from "@ampm/core";
import type { Request } from "express";
import { z } from "zod";

import { octetStreamBody, readBoundedBody } from "../../../common/bounded-body.js";
import type { Access } from "../../../common/request-context.js";
import { UploadRoute } from "../../../common/upload-slot/upload-route.decorator.js";
import { ZodBody, ZodParams } from "../../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../../policy/decorators.js";
import type { Principal } from "../../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../../policy/weddings-feature.guard.js";
import { ContractFiles } from "./contract-files.service.js";
import { ContractMoves } from "./contract-moves.service.js";
import { ContractsService } from "./contracts.service.js";
import { toClientContract } from "./contracts.view.js";

const projectParam = z.object({ projectId: uuid });
const contractParam = z.object({ projectId: uuid, contractId: uuid });

type ProjectParam = z.infer<typeof projectParam>;
type ContractParam = z.infer<typeof contractParam>;

const KEY = "budget.contracts_client";
const HERE = { projectParam: "projectId" } as const;
const AMONG: readonly ContractParty[] = ["client"];

/**
 * AMPM's contract with a wedding's own client (D-324, permission-matrix §5.7), for the team: Finance, the Super
 * Admin and the wedding's Project Manager keep it, and Sales reads it. Behind the `weddings` switch.
 */
@Controller("projects-admin/weddings/:projectId/contracts/client")
@UseGuards(WeddingsFeatureGuard)
export class ClientContractsController {
  constructor(
    private readonly contracts: ContractsService,
    private readonly moves: ContractMoves,
    private readonly files: ContractFiles,
  ) {}

  @Get()
  @RequirePermission(`${KEY}.read`, HERE)
  async list(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ClientContractList> {
    const rows = await this.contracts.list(principal, access, projectId, AMONG);
    return { items: rows.map(toClientContract) };
  }

  @Post()
  @HttpCode(201)
  @RequirePermission(`${KEY}.create`, HERE)
  @SelfAudited()
  async create(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(clientContractCreateRequest) body: ClientContractCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ClientContract> {
    return toClientContract(
      await this.contracts.createForClient(principal, access, projectId, body),
    );
  }

  @Patch(":contractId")
  @RequirePermission(`${KEY}.update`, HERE)
  @SelfAudited()
  async update(
    @ZodParams(contractParam) params: ContractParam,
    @ZodBody(clientContractUpdateRequest) body: ClientContractUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ClientContract> {
    const at = { ...params, among: AMONG };
    return toClientContract(await this.contracts.update(principal, access, at, body));
  }

  @Post(":contractId/moves")
  @HttpCode(200)
  @RequirePermission(`${KEY}.update`, HERE)
  @SelfAudited()
  async move(
    @ZodParams(contractParam) params: ContractParam,
    @ZodBody(contractMoveRequest) body: ContractMoveRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ClientContract> {
    const at = { ...params, among: AMONG };
    return toClientContract(await this.moves.move(principal, access, at, body));
  }

  // The file is the raw body, read here, after the guards and in an upload slot (D-187).
  @Post(":contractId/file")
  @HttpCode(200)
  @RequirePermission(`${KEY}.update`, HERE)
  @UploadRoute()
  @SelfAudited()
  async attach(
    @ZodParams(contractParam) params: ContractParam,
    @Req() req: Request,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ClientContract> {
    const bytes = await readBoundedBody(req, octetStreamBody(MAX_DOCUMENT_UPLOAD_BYTES));
    const at = { ...params, among: AMONG };
    return toClientContract(await this.files.attach(principal, access, at, bytes));
  }

  /** A POST, because each link is a recorded access of its own. */
  @Post(":contractId/file/link")
  @HttpCode(201)
  @RequirePermission(`${KEY}.read`, HERE)
  @SelfAudited()
  link(
    @ZodParams(contractParam) params: ContractParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DocumentLinkView> {
    return this.files.link(principal, access, { ...params, among: AMONG });
  }
}
