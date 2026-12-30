import { Injectable } from "@nestjs/common";
import {
  errors,
  MAX_ARTIST_FILES,
  type ArtistFileUploadQuery,
  type DocumentLinkView,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { DocumentVersionsService } from "../documents/document-versions.service.js";
import type { DocumentOwner, DocumentRow } from "../documents/documents.repository.js";
import { DocumentsService } from "../documents/documents.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { ArtistsRepository } from "./artists.repository.js";
import type { ArtistAt } from "./artists.service.js";

const OWNER = "artist_booking";
const ownerOf = (artistId: string): DocumentOwner => ({ ownerType: OWNER, ownerId: artistId });

const tooMany = () =>
  errors.conflict(`An act can have at most ${MAX_ARTIST_FILES} files: take one off first`);

/**
 * The papers of an act (TW-64, D-405): its technical rider, a list of its songs, a track. They are documents the act
 * owns, always the team's own, opened through a 15-minute link.
 */
@Injectable()
export class ArtistFiles {
  constructor(
    private readonly records: WeddingRecords,
    private readonly artists: ArtistsRepository,
    private readonly documents: DocumentsService,
    private readonly versions: DocumentVersionsService,
  ) {}

  /** The papers of these acts, by the act, newest first; the caller has shown that it reaches them. */
  async of(artistIds: readonly string[]): Promise<ReadonlyMap<string, DocumentRow[]>> {
    const rows = await this.versions.latestOf(OWNER, artistIds);
    return new Map(artistIds.map((id) => [id, rows.filter(({ ownerId }) => ownerId === id)]));
  }

  /** Whether somebody may add a file to it: asked before the file is read. */
  async assertTakesFile(principal: Principal, access: Access, at: ArtistAt): Promise<void> {
    await this.records.requireOpen(principal, access, at.projectId);
    await this.require(at);
    if ((await this.versions.countLive(ownerOf(at.artistId))) >= MAX_ARTIST_FILES) throw tooMany();
  }

  async add(
    principal: Principal,
    { projectId, artistId }: ArtistAt,
    { title, isRider }: ArtistFileUploadQuery,
    bytes: Buffer,
  ): Promise<void> {
    const owner = ownerOf(artistId);
    const documentType = isRider ? ("rider" as const) : ("other" as const);
    const file = { owner, projectId, accountId: null, documentType, title, bytes };
    await this.documents.store(
      { ...file, previousVersionId: null },
      staffId(principal),
      async (_document, tx) => {
        await this.records.hold(projectId, tx);
        if ((await this.versions.countLive(owner, tx)) > MAX_ARTIST_FILES) throw tooMany();
      },
    );
  }

  /** A 15-minute link to one of an act's files. */
  async link(
    principal: Principal,
    access: Access,
    at: ArtistAt,
    documentId: string,
  ): Promise<DocumentLinkView> {
    await this.records.require(principal, access, at.projectId);
    await this.require(at);
    return this.documents.mintLink(documentId, ownerOf(at.artistId), staffId(principal));
  }

  async remove(
    principal: Principal,
    access: Access,
    at: ArtistAt,
    documentId: string,
  ): Promise<void> {
    await this.records.requireOpen(principal, access, at.projectId);
    await this.require(at);
    const owner = ownerOf(at.artistId);
    await this.versions.removeWithVersions(documentId, owner, staffId(principal), (tx) =>
      this.records.hold(at.projectId, tx),
    );
  }

  private async require({ projectId, artistId }: ArtistAt): Promise<void> {
    if (!(await this.artists.find(projectId, artistId))) throw errors.notFound();
  }
}
