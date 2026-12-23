import { Injectable } from "@nestjs/common";
import { errors, type DocumentLinkView, type WeddingFileList } from "@ampm/core";
import { canWeddingFile } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { DocumentReads } from "../documents/document-reads.service.js";
import { DocumentVersionsService } from "../documents/document-versions.service.js";
import type { DocumentOwner } from "../documents/documents.repository.js";
import { DocumentsService } from "../documents/documents.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import {
  copiesOf,
  filesOf,
  keptFiles,
  type KeptFile,
  type WeddingFileAt,
} from "./wedding-file.types.js";
import { newestFirst, toPaperFile, toWeddingFile } from "./wedding-files.view.js";
import { WeddingPapers } from "./wedding-papers.service.js";

/**
 * Every file of a wedding a member of staff may open (TW-44, D-339): those kept with the wedding itself, by what kind
 * each is, and those of its records, by who reads the record. One they may not open is not there at all: neither in the
 * list nor by its id.
 */
@Injectable()
export class WeddingFiles {
  constructor(
    private readonly records: WeddingRecords,
    private readonly versions: DocumentVersionsService,
    private readonly reads: DocumentReads,
    private readonly documents: DocumentsService,
    private readonly papers: WeddingPapers,
  ) {}

  async list(principal: Principal, access: Access, projectId: string): Promise<WeddingFileList> {
    await this.records.require(principal, access, projectId);
    const [kept, papers] = await Promise.all([
      this.kept(principal, projectId),
      this.papers.forTeam(principal, projectId),
    ]);
    const rows = [...kept.flatMap(copiesOf), ...papers.map(({ document }) => document)];
    const authors = await this.reads.authorsOf(rows);
    const files = [
      ...kept.map((file) => toWeddingFile(file, authors)),
      ...papers.map((paper) => toPaperFile(paper, authors)),
    ];
    return { items: newestFirst(files) };
  }

  /** A 15-minute link to a copy of one, an earlier copy included. */
  async link(
    principal: Principal,
    access: Access,
    { projectId, fileId }: WeddingFileAt,
  ): Promise<DocumentLinkView> {
    await this.records.require(principal, access, projectId);
    const owner = await this.ownerOf(principal, projectId, fileId);
    if (!owner) throw errors.notFound();
    return this.documents.mintLink(fileId, owner, staffId(principal));
  }

  /** The one a change names, by its newest copy: the 404 of one that is not there when it isn't theirs to read. */
  async require(principal: Principal, { projectId, fileId }: WeddingFileAt): Promise<KeptFile> {
    const [file] = keptFiles([await this.versions.requireLatest(fileId, filesOf(projectId))]);
    if (!file || !this.reaches(principal, projectId, file)) throw errors.notFound();
    return file;
  }

  private async kept(principal: Principal, projectId: string): Promise<KeptFile[]> {
    const files = keptFiles(await this.versions.listByOwner(filesOf(projectId)));
    return files.filter((file) => this.reaches(principal, projectId, file));
  }

  private reaches(principal: Principal, projectId: string, { type }: KeptFile): boolean {
    return canWeddingFile(toPolicyPrincipal(principal), "read", { projectId, type });
  }

  /** What the document hangs on, when this person may open it. */
  private async ownerOf(
    principal: Principal,
    projectId: string,
    documentId: string,
  ): Promise<DocumentOwner | null> {
    const kept = await this.kept(principal, projectId);
    if (kept.some((file) => copiesOf(file).some(({ id }) => id === documentId))) {
      return filesOf(projectId);
    }
    const papers = await this.papers.forTeam(principal, projectId);
    return papers.find((paper) => paper.documentId === documentId)?.owner ?? null;
  }
}
