import { errors, WEDDING_FILES_MAX } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import type { DocumentVersionsService } from "../documents/document-versions.service.js";
import { filesOf } from "./wedding-file.types.js";

const FULL = `A wedding keeps ${WEDDING_FILES_MAX} files at most. Take one off first.`;

/**
 * Refuses one more file on a wedding that keeps as many as it may, whoever sent them. Asked before the file is read,
 * and again inside the change that adds it, where that one is counted already.
 *
 * @example
 * await assertRoom(versions, projectId); // before the body is read
 * await assertRoom(versions, projectId, tx); // once the wedding is held still
 */
export async function assertRoom(
  versions: DocumentVersionsService,
  projectId: string,
  tx?: Prisma.TransactionClient,
): Promise<void> {
  const count = await versions.countLive(filesOf(projectId), tx);
  if (count > (tx ? WEDDING_FILES_MAX : WEDDING_FILES_MAX - 1)) throw errors.conflict(FULL);
}
