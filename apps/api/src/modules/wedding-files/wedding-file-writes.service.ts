import { Injectable } from "@nestjs/common";
import {
  errors,
  WEDDING_FILE_VERSIONS_MAX,
  type WeddingFileList,
  type WeddingFileType,
  type WeddingFileUploadQuery,
} from "@ampm/core";
import { canWeddingFile, type WeddingFileAction } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { DocumentReads } from "../documents/document-reads.service.js";
import { DocumentVersionsService } from "../documents/document-versions.service.js";
import { DocumentsService } from "../documents/documents.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import {
  copiesOf,
  familyCopyOf,
  filesOf,
  type KeptFile,
  type WeddingFileAt,
} from "./wedding-file.types.js";
import { assertRoom } from "./wedding-file-room.js";
import { WeddingFileNotices } from "./wedding-file-notices.js";
import { WeddingFiles } from "./wedding-files.service.js";

const FAMILYS_OWN = "The family sent this file, so it stays as they sent it";
const HAS_IT = "The family can open this already";
const HASNT_IT = "The family can’t open this file";
const OTHER_KIND = "A newer version is the same kind of file as the one it follows";

/**
 * What the team does with the files kept with a wedding itself (TW-44, D-339): adds one, gives it a newer version,
 * shows it to the family or takes it back, and takes it off. A new file, and each newer version of one, is the team's
 * own until somebody who may shares it: the family keeps the version it was given. Every change answers with the list
 * as it leaves it.
 */
@Injectable()
export class WeddingFileWrites {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly files: WeddingFiles,
    private readonly versions: DocumentVersionsService,
    private readonly reads: DocumentReads,
    private readonly documents: DocumentsService,
    private readonly notices: WeddingFileNotices,
  ) {}

  /** `readFile` runs once every check that needs no file has passed, so a refused caller sends nothing. */
  async add(
    principal: Principal,
    access: Access,
    projectId: string,
    { type, title, replaces }: WeddingFileUploadQuery,
    readFile: () => Promise<Buffer>,
  ): Promise<WeddingFileList> {
    await this.records.requireOpen(principal, access, projectId);
    assertMay(principal, replaces ? "update" : "create", projectId, type);
    if (replaces) await this.follows(principal, { projectId, fileId: replaces }, type);
    else await assertRoom(this.versions, projectId);
    const owner = filesOf(projectId);
    await this.documents.store(
      {
        owner,
        accountId: null,
        projectId,
        documentType: type,
        title,
        bytes: await readFile(),
        previousVersionId: replaces ?? null,
      },
      staffId(principal),
      async ({ id }, tx) => {
        await this.records.hold(projectId, tx);
        if (replaces) await this.versions.lockLatest(replaces, owner, id, tx);
        else await assertRoom(this.versions, projectId, tx);
      },
    );
    return this.files.list(principal, access, projectId);
  }

  /** Lets the family open its newest version, and tells them. */
  async share(principal: Principal, access: Access, at: WeddingFileAt): Promise<WeddingFileList> {
    const file = await this.changing(principal, access, at, "share");
    if (file.latest.visibility === "client") throw errors.conflict(HAS_IT);
    await this.held(at, async (tx) => {
      const by = { actorId: staffId(principal), projectId: at.projectId, tx };
      await this.versions.show([file.latest], "client", by);
    });
    await this.notices.shared(at.projectId);
    return this.files.list(principal, access, at.projectId);
  }

  /** Takes every version of it back from the family. */
  async takeBack(
    principal: Principal,
    access: Access,
    at: WeddingFileAt,
  ): Promise<WeddingFileList> {
    const file = await this.changing(principal, access, at, "share");
    if (await this.isFamilys(file)) throw errors.conflict(FAMILYS_OWN);
    if (!familyCopyOf(file)) throw errors.conflict(HASNT_IT);
    await this.held(at, async (tx) => {
      const by = { actorId: staffId(principal), projectId: at.projectId, tx };
      await this.versions.show(copiesOf(file), "internal", by);
    });
    return this.files.list(principal, access, at.projectId);
  }

  /** Takes it off the wedding, every version of it. */
  async remove(principal: Principal, access: Access, at: WeddingFileAt): Promise<WeddingFileList> {
    await this.changing(principal, access, at, "delete");
    const owner = filesOf(at.projectId);
    await this.versions.removeWithVersions(at.fileId, owner, staffId(principal), (tx) =>
      this.records.hold(at.projectId, tx),
    );
    return this.files.list(principal, access, at.projectId);
  }

  /** The file somebody would change, on a wedding that still takes changes. */
  private async changing(
    principal: Principal,
    access: Access,
    at: WeddingFileAt,
    action: WeddingFileAction,
  ): Promise<KeptFile> {
    await this.records.requireOpen(principal, access, at.projectId);
    const file = await this.files.require(principal, at);
    assertMay(principal, action, at.projectId, file.type);
    return file;
  }

  /** The wedding held still, and the file still the newest of its versions. */
  private held(
    { projectId, fileId }: WeddingFileAt,
    change: (tx: Prisma.TransactionClient) => Promise<void>,
  ): Promise<void> {
    return this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      await this.versions.lockLatest(fileId, filesOf(projectId), null, tx);
      await change(tx);
    });
  }

  /** Refuses a newer version of what the family sent, of another kind of file, or of one with too many already. */
  private async follows(
    principal: Principal,
    at: WeddingFileAt,
    type: WeddingFileType,
  ): Promise<void> {
    const file = await this.files.require(principal, at);
    if (file.type !== type) throw errors.validation([{ path: "type", message: OTHER_KIND }]);
    if (await this.isFamilys(file)) throw errors.conflict(FAMILYS_OWN);
    if (file.earlier.length + 1 >= WEDDING_FILE_VERSIONS_MAX) {
      throw errors.conflict(`A file has ${WEDDING_FILE_VERSIONS_MAX} versions at most`);
    }
  }

  private async isFamilys({ latest }: KeptFile): Promise<boolean> {
    const authors = await this.reads.authorsOf([latest]);
    return [...authors.values()].some(({ isClient }) => isClient);
  }
}

function assertMay(
  principal: Principal,
  action: WeddingFileAction,
  projectId: string,
  type: WeddingFileType,
): void {
  if (canWeddingFile(toPolicyPrincipal(principal), action, { projectId, type })) return;
  throw errors.forbidden(
    action === "share"
      ? "Whoever runs the wedding shares its files with the family"
      : "You can’t do that with this kind of file",
  );
}
