import { Injectable } from "@nestjs/common";
import { errors, TASK_FILES_MAX, type DocumentLinkView } from "@ampm/core";
import { canTask } from "@ampm/policy";

import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { DocumentVersionsService } from "../documents/document-versions.service.js";
import type { DocumentOwner, DocumentRow } from "../documents/documents.repository.js";
import { DocumentsService } from "../documents/documents.service.js";
import { assertMay, peopleOf, TaskAccess } from "./task-access.service.js";
import type { TaskRow } from "./tasks.repository.js";

const ownerOf = (taskId: string): DocumentOwner => ({ ownerType: "task", ownerId: taskId });

const tooMany = () =>
  errors.conflict(`A task can hold at most ${TASK_FILES_MAX} files: take one off first`);

/**
 * The files kept with a task (TW-71): a PDF or a picture, filed as Module N documents the task owns and always
 * internal, opened through a 15-minute link. Anyone who may change the task adds one; whoever added it takes
 * it off again, or someone who may take off the task itself.
 */
@Injectable()
export class TaskFiles {
  constructor(
    private readonly access: TaskAccess,
    private readonly documents: DocumentsService,
    private readonly versions: DocumentVersionsService,
  ) {}

  /** A task's files, newest first, for a reader who has been shown to reach the task. */
  async of(taskId: string): Promise<DocumentRow[]> {
    return (await this.versions.listByOwner(ownerOf(taskId))).map(({ latest }) => latest);
  }

  /** The task, for someone who may add a file to it: asked before the file is read. */
  async forUpload(principal: Principal, taskId: string): Promise<TaskRow> {
    const row = await this.access.require(principal, taskId);
    this.assertChanges(principal, row);
    if ((await this.versions.countLive(ownerOf(taskId))) >= TASK_FILES_MAX) throw tooMany();
    return row;
  }

  async add(
    principal: Principal,
    row: TaskRow,
    file: { readonly title: string; readonly bytes: Buffer },
  ): Promise<void> {
    const owner = ownerOf(row.id);
    await this.documents.store(
      {
        owner,
        accountId: null,
        projectId: row.projectId,
        documentType: "other",
        title: file.title,
        bytes: file.bytes,
        previousVersionId: null,
      },
      staffId(principal),
      async (_document, tx) => {
        await this.access.holdWedding(row, tx);
        if ((await this.versions.countLive(owner, tx)) > TASK_FILES_MAX) throw tooMany();
      },
    );
  }

  /** A 15-minute link to one of the task's files. */
  async link(principal: Principal, taskId: string, documentId: string): Promise<DocumentLinkView> {
    await this.access.require(principal, taskId);
    return this.documents.mintLink(documentId, ownerOf(taskId), staffId(principal));
  }

  async remove(principal: Principal, taskId: string, documentId: string): Promise<void> {
    const row = await this.access.require(principal, taskId);
    this.assertChanges(principal, row);
    const { latest } = await this.versions.requireLatest(documentId, ownerOf(taskId));
    const mayRemoveAny = canTask(toPolicyPrincipal(principal), "delete", peopleOf(row));
    if (latest.uploadedBy !== staffId(principal) && !mayRemoveAny) {
      throw errors.forbidden(
        "Only whoever added a file, or whoever runs the wedding, can remove it",
      );
    }
    await this.versions.removeWithVersions(documentId, ownerOf(taskId), staffId(principal), (tx) =>
      this.access.holdWedding(row, tx),
    );
  }

  /** They may change the task, and its wedding is not closed. */
  private assertChanges(principal: Principal, row: TaskRow): void {
    assertMay(principal, "update", row);
    if (row.project?.status === "closed") throw errors.conflict("This wedding is closed");
  }
}
