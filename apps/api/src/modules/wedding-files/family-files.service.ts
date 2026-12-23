import { Injectable } from "@nestjs/common";
import {
  errors,
  type DocumentLinkView,
  type FamilyFileList,
  type FamilyFileUploadQuery,
} from "@ampm/core";

import { ClientWeddingGate } from "../../policy/client-wedding-gate.js";
import type { Principal } from "../../policy/principal.types.js";
import { DocumentReads } from "../documents/document-reads.service.js";
import { DocumentVersionsService } from "../documents/document-versions.service.js";
import type { DocumentOwner, DocumentRow } from "../documents/documents.repository.js";
import { DocumentsService } from "../documents/documents.service.js";
import { ClientWeddingsService } from "../projects/client-weddings.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { familyCopyOf, filesOf, type WeddingFileAt } from "./wedding-file.types.js";
import { WeddingFileNotices } from "./wedding-file-notices.js";
import { assertRoom } from "./wedding-file-room.js";
import { newestFirst, toFamilyFile, toFamilyPaper } from "./wedding-files.view.js";
import { WeddingPapers } from "./wedding-papers.service.js";

/**
 * The files a wedding's own family opens (CP-38, D-339): what AMPM shared of those kept with the wedding, what they
 * sent themselves, and the papers of what they were sent already. Both representatives open all of them. A file they
 * may not open is the 404 of one that is not there, and another wedding's is no different (AC-20.5).
 */
@Injectable()
export class FamilyFiles {
  constructor(
    private readonly weddings: ClientWeddingsService,
    private readonly gate: ClientWeddingGate,
    private readonly records: WeddingRecords,
    private readonly versions: DocumentVersionsService,
    private readonly reads: DocumentReads,
    private readonly documents: DocumentsService,
    private readonly papers: WeddingPapers,
    private readonly notices: WeddingFileNotices,
  ) {}

  async list(principal: Principal, projectId: string): Promise<FamilyFileList> {
    await this.weddings.requireOwn(principal, projectId);
    const [kept, papers] = await Promise.all([
      this.kept(projectId),
      this.papers.forFamily(projectId),
    ]);
    const authors = await this.reads.authorsOf(kept);
    const files = [
      ...kept.map((row) => toFamilyFile(row, authors)),
      ...papers.flatMap((paper) => toFamilyPaper(paper)),
    ];
    return { items: newestFirst(files) };
  }

  /**
   * Adds a file of theirs, which the wedding's team and the other representative open too. `readFile` runs once every
   * check that needs no file has passed. A demo prospect adds none (permission-matrix §6).
   */
  async add(
    principal: Principal,
    projectId: string,
    { type, title }: FamilyFileUploadQuery,
    readFile: () => Promise<Buffer>,
  ): Promise<FamilyFileList> {
    if (principal.type !== "client") throw errors.notFound();
    await this.weddings.requireOwn(principal, projectId);
    await this.gate.assertWritable(principal, "wedding_workspace", projectId);
    await assertRoom(this.versions, projectId);
    await this.documents.store(
      {
        owner: filesOf(projectId),
        accountId: null,
        projectId,
        documentType: type,
        title,
        bytes: await readFile(),
        previousVersionId: null,
        visibility: "client",
      },
      principal.userId,
      async (_document, tx) => {
        await this.records.hold(projectId, tx);
        await assertRoom(this.versions, projectId, tx);
      },
    );
    await this.notices.added(projectId);
    return this.list(principal, projectId);
  }

  /** A 15-minute link to one of those they may open now. */
  async link(
    principal: Principal,
    { projectId, fileId }: WeddingFileAt,
  ): Promise<DocumentLinkView> {
    if (principal.type !== "client" && principal.type !== "demo") throw errors.notFound();
    await this.weddings.requireOwn(principal, projectId);
    const owner = await this.ownerOf(projectId, fileId);
    if (!owner) throw errors.notFound();
    return this.documents.mintLink(fileId, owner, principal.userId);
  }

  /** Of each file kept with the wedding, the copy that is theirs to open. */
  private async kept(projectId: string): Promise<DocumentRow[]> {
    const files = await this.versions.listByOwner(filesOf(projectId));
    return files.flatMap((file) => familyCopyOf(file) ?? []);
  }

  private async ownerOf(projectId: string, documentId: string): Promise<DocumentOwner | null> {
    const kept = await this.kept(projectId);
    if (kept.some(({ id }) => id === documentId)) return filesOf(projectId);
    const papers = await this.papers.forFamily(projectId);
    return papers.find((paper) => paper.documentId === documentId)?.owner ?? null;
  }
}
