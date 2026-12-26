import { Injectable } from "@nestjs/common";
import { errors, type DocumentLinkView } from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { DocumentsService } from "../documents/documents.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { renderRoster } from "./roster-paper.js";
import { Roster } from "./roster.service.js";

/** On no list of the wedding's files, the family's least of all: only its own link opens one. */
const OWNER = "staff_roster";

/** The whole roster as a PDF (TW-72), for those who write it: made from what the page shows them, and nothing else. */
@Injectable()
export class RosterFiles {
  constructor(
    private readonly records: WeddingRecords,
    private readonly roster: Roster,
    private readonly documents: DocumentsService,
  ) {}

  /** A link to it as it stands now; the last file again when nothing in it has changed. */
  async link(
    principal: Principal,
    access: Access,
    projectId: string,
    now: Date = new Date(),
  ): Promise<DocumentLinkView> {
    const { name: wedding } = await this.records.require(principal, access, projectId);
    const { functions, shifts } = await this.roster.read(principal, projectId);
    const standing = shifts.filter(({ status }) => status !== "cancelled");
    if (standing.length === 0) throw errors.conflict("Nobody is on the roster yet");
    const owner = { ownerType: OWNER, ownerId: projectId };
    const document = await this.documents.keepLatest(
      {
        owner,
        accountId: null,
        projectId,
        documentType: "schedule",
        title: `Staff roster, ${wedding}`,
        bytes: await renderRoster({ wedding, functions, shifts: standing }, now),
      },
      staffId(principal),
    );
    return this.documents.mintLink(document.id, owner, staffId(principal));
  }
}
