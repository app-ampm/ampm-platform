import type {
  ClientRequest,
  ClientRequestDetail,
  ClientRequestMessage,
  ClientRequestNote,
  StaffClientRequest,
  StaffClientRequestDetail,
} from "@ampm/core";

import { functionNamed } from "../../db/wedding-functions.js";
import type { CommentRow } from "../comments/comments.repository.js";
import type { RequestRow } from "./client-requests.repository.js";

/** One request as its family's list shows it. */
export function toRequest(row: RequestRow): ClientRequest {
  return {
    id: row.id,
    number: row.number,
    requestType: row.requestType,
    status: row.status,
    outcome: row.outcome,
    title: row.title,
    topic: row.topic,
    function: functionNamed(row.weddingFunction),
    wedding: { id: row.project.id, name: row.project.name },
    askedBy: row.requestedBy,
    askedAt: row.createdAt.toISOString(),
    isWrittenByAmpm: row.writtenBy !== null,
    isFromChat: row.chatMessage !== null,
    takenBy: row.assignee,
    statusSince: row.statusSince.toISOString(),
  };
}

/** One request in full, for one of its family. */
export const toDetail = (
  row: RequestRow,
  may: Pick<ClientRequestDetail, "canReply" | "canWithdraw">,
): ClientRequestDetail => ({ ...toRequest(row), description: row.description, ...may });

/** One request as the team's queue shows it. */
export const toStaffRequest = (row: RequestRow): StaffClientRequest => ({
  ...toRequest(row),
  wedding: row.project,
  writtenBy: row.writtenBy,
});

/** One request in full, for the team; `cost` only for a reader of the wedding's whole budget. */
export const toStaffDetail = (
  row: RequestRow,
  beside: Pick<StaffClientRequestDetail, "cost" | "can">,
): StaffClientRequestDetail => ({
  ...toStaffRequest(row),
  description: row.description,
  respondedBy: row.respondedBy,
  respondedAt: row.respondedAt?.toISOString() ?? null,
  ...beside,
});

/** One note of the team's own. */
export const toNote = ({ id, body, author, createdAt }: CommentRow): ClientRequestNote => ({
  id,
  body,
  author: { id: author.id, name: author.name },
  createdAt: createdAt.toISOString(),
});

/** One line of the thread, as both sides read it. */
export const toMessage = ({ id, body, author, createdAt }: CommentRow): ClientRequestMessage => ({
  id,
  body,
  author: {
    id: author.id,
    name: author.name,
    side: author.userType === "staff" ? "ampm" : "client",
  },
  createdAt: createdAt.toISOString(),
});
