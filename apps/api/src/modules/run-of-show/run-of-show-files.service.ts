import { Injectable } from "@nestjs/common";
import { cueChanges, errors, type DocumentLinkView, type FunctionRunOfShow } from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { DocumentsService } from "../documents/documents.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import type { SheetAt } from "./cues.repository.js";
import { renderRunOfShow } from "./run-of-show-paper.js";
import { RunOfShow } from "./run-of-show.service.js";

/** On no list of the wedding's files, the family's least of all: only its own link opens one. */
const OWNER = "run_of_show";

/** Which version of the sheet a reader has, for the top of the paper. */
function standingOf({ cues, sent }: FunctionRunOfShow): string {
  if (!sent) return "Not sent to the crew yet";
  const isAsSent = cues === null || cueChanges(sent.cues, cues).length === 0;
  return isAsSent ? `Version ${sent.version}` : `Changed since version ${sent.version}`;
}

/** A function's run of show as a PDF (TW-73): made from what its reader is given on the page, and nothing else. */
@Injectable()
export class RunOfShowFiles {
  constructor(
    private readonly records: WeddingRecords,
    private readonly runOfShow: RunOfShow,
    private readonly documents: DocumentsService,
  ) {}

  /** A link to it as it stands now; the last file again when nothing in it has changed. */
  async link(
    principal: Principal,
    access: Access,
    { projectId, functionId }: SheetAt,
    now: Date = new Date(),
  ): Promise<DocumentLinkView> {
    const { name: wedding } = await this.records.require(principal, access, projectId);
    const { functions } = await this.runOfShow.read(principal, projectId);
    const entry = functions.find((row) => row.function.id === functionId);
    if (!entry) throw errors.notFound();
    const cues = entry.cues ?? entry.sent?.cues ?? [];
    if (cues.length === 0) throw errors.conflict("There is nothing on it to print yet");
    const paper = { wedding, function: entry.function, cues, standing: standingOf(entry) };
    const owner = { ownerType: OWNER, ownerId: functionId };
    const document = await this.documents.keepLatest(
      {
        owner,
        accountId: null,
        projectId,
        documentType: "schedule",
        title: `Run of show, ${entry.function.name}`,
        bytes: await renderRunOfShow(paper, now),
      },
      staffId(principal),
    );
    return this.documents.mintLink(document.id, owner, staffId(principal));
  }
}
