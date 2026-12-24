import { Injectable } from "@nestjs/common";
import {
  errors,
  type ClientFunctionDetail,
  type DocumentLinkView,
  type DocumentType,
  type ProgrammeFileRequest,
} from "@ampm/core";

import type { Principal } from "../../../policy/principal.types.js";
import type { DocumentOwner } from "../../documents/documents.repository.js";
import { DocumentsService } from "../../documents/documents.service.js";
import { ClientWeddingsService } from "../../projects/client-weddings.service.js";
import { ClientFunctionsService } from "../client-functions.service.js";
import { programmeCalendar } from "./programme-calendar.js";
import { renderProgramme, type ProgrammeOf } from "./programme-sheet.js";

const CANCELLED = "This function isn’t happening any more, so there’s no programme of it";
const NOTHING_SHARED = "AMPM hasn’t shared how this one goes yet";
const NO_FUNCTIONS = "AMPM hasn’t added any functions yet";

interface AsFile {
  readonly documentType: DocumentType;
  readonly name: string;
  readonly make: (of: ProgrammeOf, now: Date) => Buffer | Promise<Buffer>;
}

const FILES: Readonly<Record<ProgrammeFileRequest["as"], AsFile>> = {
  pdf: { documentType: "schedule", name: "Programme", make: renderProgramme },
  calendar: { documentType: "calendar", name: "Calendar", make: programmeCalendar },
};

/**
 * A family's programme as a file (CP-23, CP-38, D-339): a PDF, or the days for a phone's calendar, made when they ask
 * for it and kept, so AMPM can show later what they were given. It is made from the family's own answers and nothing
 * else, so a line the team keeps to itself has no way in (AC-07.3). A demo prospect has the sample wedding's.
 */
@Injectable()
export class ProgrammeFiles {
  constructor(
    private readonly weddings: ClientWeddingsService,
    private readonly functions: ClientFunctionsService,
    private readonly documents: DocumentsService,
  ) {}

  /** A link to the file as things stand now; the last one again when nothing in it has changed. */
  async link(
    principal: Principal,
    projectId: string,
    { as, functionId }: ProgrammeFileRequest,
    now: Date = new Date(),
  ): Promise<DocumentLinkView> {
    if (principal.type !== "client" && principal.type !== "demo") throw errors.notFound();
    const { name: wedding } = await this.weddings.requireOwn(principal, projectId);
    const functions = await (functionId === null
      ? this.every(principal, projectId)
      : this.one(principal, projectId, functionId, as));
    const { documentType, name, make } = FILES[as];
    const owner: DocumentOwner =
      functionId === null
        ? { ownerType: "wedding_project", ownerId: projectId }
        : { ownerType: "function", ownerId: functionId };
    const [only] = functions;
    const document = await this.documents.keepLatest(
      {
        owner,
        accountId: null,
        projectId,
        documentType,
        title: functionId === null || !only ? name : `${name}, ${only.name}`,
        bytes: await make({ wedding, functions }, now),
      },
      principal.userId,
    );
    return this.documents.mintLink(document.id, owner, principal.userId);
  }

  private async one(
    principal: Principal,
    projectId: string,
    id: string,
    as: ProgrammeFileRequest["as"],
  ): Promise<ClientFunctionDetail[]> {
    const fn = await this.functions.get(principal, projectId, id);
    if (fn.status === "cancelled") throw errors.conflict(CANCELLED);
    if (as === "pdf" && fn.programme.length === 0) throw errors.conflict(NOTHING_SHARED);
    return [fn];
  }

  /** Every function that still stands, in the order they happen. */
  private async every(principal: Principal, projectId: string): Promise<ClientFunctionDetail[]> {
    const { items } = await this.functions.list(principal, projectId);
    const standing = items.filter(({ status }) => status !== "cancelled");
    if (standing.length === 0) throw errors.conflict(NO_FUNCTIONS);
    return Promise.all(standing.map(({ id }) => this.functions.get(principal, projectId, id)));
  }
}
