import { Injectable } from "@nestjs/common";

import { DocumentsRepository, type DocumentRow } from "./documents.repository.js";

/** Whoever added a file. */
export interface DocumentAuthor {
  readonly name: string;
  /** One of the client's side, and not of AMPM. */
  readonly isClient: boolean;
}

/**
 * Documents for a list that gathers those of several records (a wedding's files, D-339). The caller has found each one
 * through the record that owns it, and has shown that its reader reaches that record.
 */
@Injectable()
export class DocumentReads {
  constructor(private readonly repo: DocumentsRepository) {}

  /** These documents by id; one that is gone is not there. */
  async byId(ids: readonly string[]): Promise<ReadonlyMap<string, DocumentRow>> {
    const rows = ids.length === 0 ? [] : await this.repo.listById(ids);
    return new Map(rows.map((row) => [row.id, row]));
  }

  /** Who added these, by the id each document keeps of them. */
  async authorsOf(
    rows: readonly Pick<DocumentRow, "uploadedBy">[],
  ): Promise<ReadonlyMap<string, DocumentAuthor>> {
    const ids = [...new Set(rows.map(({ uploadedBy }) => uploadedBy))].filter((id) => id !== null);
    const people = ids.length === 0 ? [] : await this.repo.uploaders(ids);
    return new Map(
      people.map(({ id, name, userType }) => [id, { name, isClient: userType === "client" }]),
    );
  }
}
