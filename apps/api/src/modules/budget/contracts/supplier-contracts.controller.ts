import { Controller, Get, HttpCode, Patch, Post, Req, UseGuards } from "@nestjs/common";
import {
  contractMoveRequest,
  MAX_DOCUMENT_UPLOAD_BYTES,
  supplierContractCreateRequest,
  supplierContractUpdateRequest,
  uuid,
  type ContractMoveRequest,
  type ContractParty,
  type DocumentLinkView,
  type SupplierContract,
  type SupplierContractCreateRequest,
  type SupplierContractList,
  type SupplierContractUpdateRequest,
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
import { toSupplierContract } from "./contracts.view.js";

const projectParam = z.object({ projectId: uuid });
const contractParam = z.object({ projectId: uuid, contractId: uuid });

type ProjectParam = z.infer<typeof projectParam>;
type ContractParam = z.infer<typeof contractParam>;

const KEY = "budget.contracts_vendors_hotels";
/** The hotel and vendor teams pass with their own side, which `ContractsService` narrows to. */
const HERE = { projectParam: "projectId", sided: true } as const;
const AMONG: readonly ContractParty[] = ["hotel", "vendor"];

/**
 * AMPM's contracts with the hotels and vendors of a wedding (D-324, permission-matrix §5.7). RESTRICTED-FINANCE:
 * what AMPM pays them, for the hotel team, the vendor team, the wedding's Project Manager, Finance and the Super
 * Admin, and never for a client. Behind the `weddings` switch.
 */
@Controller("projects-admin/weddings/:projectId/contracts/suppliers")
@UseGuards(WeddingsFeatureGuard)
export class SupplierContractsController {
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
  ): Promise<SupplierContractList> {
    const rows = await this.contracts.list(principal, access, projectId, AMONG);
    return { items: rows.map(toSupplierContract) };
  }

  @Post()
  @HttpCode(201)
  @RequirePermission(`${KEY}.create`, HERE)
  @SelfAudited()
  async create(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(supplierContractCreateRequest) body: SupplierContractCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<SupplierContract> {
    return toSupplierContract(
      await this.contracts.createForSupplier(principal, access, projectId, body),
    );
  }

  @Patch(":contractId")
  @RequirePermission(`${KEY}.update`, HERE)
  @SelfAudited()
  async update(
    @ZodParams(contractParam) params: ContractParam,
    @ZodBody(supplierContractUpdateRequest) { cost, ...body }: SupplierContractUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<SupplierContract> {
    const at = { ...params, among: AMONG };
    return toSupplierContract(
      await this.contracts.update(principal, access, at, {
        ...body,
        amount: cost,
      }),
    );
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
  ): Promise<SupplierContract> {
    const at = { ...params, among: AMONG };
    return toSupplierContract(await this.moves.move(principal, access, at, body));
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
  ): Promise<SupplierContract> {
    const bytes = await readBoundedBody(req, octetStreamBody(MAX_DOCUMENT_UPLOAD_BYTES));
    const at = { ...params, among: AMONG };
    return toSupplierContract(await this.files.attach(principal, access, at, bytes));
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
