import { Injectable } from "@nestjs/common";
import {
  errors,
  GUEST_IMPORT_PRIVATE_FIELDS,
  GUEST_IMPORT_PROBLEMS_SHOWN,
  guestImportField,
  type GuestImportCheck,
  type GuestImportField,
  type GuestImportFile,
  type GuestImportFileQuery,
  type GuestImportPlan,
  type GuestImportResult,
} from "@ampm/core";
import { can } from "@ampm/policy";

import type { Access } from "../../../common/request-context.js";
import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../../policy/principal.types.js";
import { ConfigService } from "../../admin/config/config.service.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { GuestAudit } from "../guest-audit.service.js";
import { GuestInvites } from "../guest-invites.service.js";
import { ATTENDANCE, GUEST_NEEDS, GUEST_NOTES, GUESTS } from "../guest-reach.js";
import { GuestImportRepository, type AddedHousehold } from "./guest-import.repository.js";
import { columnsToMatch } from "./import-columns.js";
import { readGuestFile } from "./import-file.js";
import { planImport, type ImportHousehold } from "./import-plan.js";
import type { ImportOffers } from "./import-rows.js";

type Tx = Prisma.TransactionClient;

/** A file that was read, by its wedding. */
export interface GuestImportRef {
  readonly projectId: string;
  readonly importId: string;
}

/** Two thousand guests with their history take a second; a busy database gets longer. */
const TIMEOUT_MS = 45_000;

/** The right each of these takes beside the one to add guests. */
const RIGHTS: Partial<Readonly<Record<GuestImportField, string>>> = {
  function: `${ATTENDANCE}.update`,
  functions: `${ATTENDANCE}.update`,
  internalNotes: `${GUEST_NOTES}.update`,
  ...Object.fromEntries(
    GUEST_IMPORT_PRIVATE_FIELDS.map((field) => [field, `${GUEST_NEEDS}.update`]),
  ),
};

/**
 * Guests from a family's own list (TW-58, AC-35.2 to AC-35.4, D-360). A file is read and its rows are kept for a day;
 * the team says what its columns are, sees what that would add, and adds it: every guest of it, or none.
 */
@Injectable()
export class GuestImports {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly imports: GuestImportRepository,
    private readonly invites: GuestInvites,
    private readonly config: ConfigService,
    private readonly audit: GuestAudit,
  ) {}

  /** Refuses a file for a wedding that takes none, before a byte of it is read. */
  async assertTakesGuests(principal: Principal, access: Access, projectId: string): Promise<void> {
    await this.records.requireOpen(principal, access, projectId);
    if (!can(toPolicyPrincipal(principal), `${GUESTS}.create`, { projectId })) {
      throw errors.forbidden("You cannot add guests");
    }
  }

  async read(
    principal: Principal,
    projectId: string,
    bytes: Buffer,
    { sheet: wanted }: GuestImportFileQuery,
  ): Promise<GuestImportFile> {
    const { sheets, sheet, table } = await readGuestFile(bytes, wanted);
    const { functions, tiers } = await this.offers(principal, projectId);
    const fields = fieldsFor(principal, projectId);
    const id = await this.imports.keep(projectId, table, staffId(principal));
    const columns = columnsToMatch(table, fields, functions);
    const people = table.rows.length;
    const offers = { fields, functions: [...functions], tiers: [...tiers] };
    return { id, people, sheets: [...sheets], sheet, columns, ...offers };
  }

  /** What the plan would add, and whom the team has to look at. Writes nothing. */
  async check(
    principal: Principal,
    access: Access,
    { projectId, importId }: GuestImportRef,
    plan: GuestImportPlan,
  ): Promise<GuestImportCheck> {
    await this.assertTakesGuests(principal, access, projectId);
    const table = await this.imports.read({ projectId, importId, actorId: staffId(principal) });
    const offers = await this.offers(principal, projectId);
    assertMay(principal, projectId, plan, offers);
    const { check } = planImport(table, plan, offers, await this.imports.known(projectId));
    return { ...check, problems: check.problems.slice(0, GUEST_IMPORT_PROBLEMS_SHOWN) };
  }

  /** Adds them, by the same plan against the list as it is now. */
  async add(
    principal: Principal,
    access: Access,
    { projectId, importId }: GuestImportRef,
    plan: GuestImportPlan,
  ): Promise<GuestImportResult> {
    await this.assertTakesGuests(principal, access, projectId);
    const offers = await this.offers(principal, projectId);
    const actorId = staffId(principal);
    const run = async (tx: Tx): Promise<GuestImportResult> => {
      // It only adds, so guests answer beside it (D-458); the team's changes and another import wait.
      await this.records.shareOpen(projectId, tx);
      await this.imports.hold(projectId, tx);
      const table = await this.imports.read({ projectId, importId, actorId }, tx);
      assertMay(principal, projectId, plan, offers);
      const known = await this.imports.known(projectId, tx);
      const { households, check } = planImport(table, plan, offers, known);
      if (households.length === 0) throw errors.validation([], "There is nobody to add.");
      const added = await this.imports.add(projectId, households, actorId, tx);
      await this.ask(projectId, households, added, actorId, tx);
      const result = { households: check.households, guests: check.guests, leftOut: check.leftOut };
      await this.imports.finish(importId, result, actorId, tx);
      await this.record({ projectId, importId }, added, { ...result, fields: fieldsOf(plan) }, tx);
      return result;
    };
    return this.prisma.$transaction(run, { timeout: TIMEOUT_MS });
  }

  private ask(
    projectId: string,
    households: readonly ImportHousehold[],
    added: readonly AddedHousehold[],
    actorId: string,
    tx: Tx,
  ): Promise<void> {
    const places = households.flatMap(({ guests }, at) =>
      guests.map(({ functionIds }, place) => ({
        guestId: added[at]!.guestIds[place]!,
        functionIds,
      })),
    );
    return this.invites.welcome(projectId, places, actorId, tx);
  }

  /** One event for the file, by what its columns were, and one for each household. */
  private async record(
    { projectId, importId }: GuestImportRef,
    added: readonly AddedHousehold[],
    after: Readonly<Record<string, unknown>>,
    tx: Tx,
  ): Promise<void> {
    const of = { action: "create", projectId } as const;
    const file = { ...of, entityType: "import_job", entityId: importId, after } as const;
    const households = added.map(({ id: entityId, guestIds }) => {
      const what = { guestIds, importJobId: importId };
      return { ...of, entityType: "family_group", entityId, after: what } as const;
    });
    await this.audit.recordAll([file, ...households], tx);
  }

  private async offers(principal: Principal, projectId: string): Promise<ImportOffers> {
    const [functions, { options: tiers }] = await Promise.all([
      this.invites.offered(principal, projectId),
      this.config.get("guests.tiers"),
    ]);
    const mayAsk = can(toPolicyPrincipal(principal), `${ATTENDANCE}.update`, { projectId });
    return { functions: mayAsk ? functions : [], tiers };
  }
}

/** What this person may say a column is. */
function fieldsFor(principal: Principal, projectId: string): GuestImportField[] {
  const policy = toPolicyPrincipal(principal);
  return guestImportField.options.filter((field) => {
    const right = RIGHTS[field];
    return right === undefined || can(policy, right, { projectId });
  });
}

const fieldsOf = ({ columns }: GuestImportPlan): GuestImportField[] =>
  columns.map(({ field }) => field);

/** Refuses a plan for what this person may not write (403), or that names what the wedding does not have (400). */
function assertMay(
  principal: Principal,
  projectId: string,
  plan: GuestImportPlan,
  { functions, tiers }: ImportOffers,
): void {
  const fields = new Set(fieldsFor(principal, projectId));
  const asks = plan.functionIds.length > 0 && !fields.has("functions");
  if (asks || fieldsOf(plan).some((field) => !fields.has(field))) {
    throw errors.forbidden("You cannot write one of these columns");
  }
  const standing = new Set(functions.map(({ id }) => id));
  const named = plan.columns.flatMap(({ functionId }) => (functionId ? [functionId] : []));
  if ([...plan.functionIds, ...named].some((id) => !standing.has(id))) {
    throw errors.validation([
      { path: "functionIds", message: "Choose one of the wedding’s functions" },
    ]);
  }
  if (plan.tier !== null && !tiers.includes(plan.tier)) {
    throw errors.validation([{ path: "tier", message: "Choose one of the groups" }]);
  }
}
