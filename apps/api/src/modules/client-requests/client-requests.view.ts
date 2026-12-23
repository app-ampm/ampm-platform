import type {
  ClientRequest,
  ClientRequestDetail,
  ClientRequestMessage,
  StaffClientRequest,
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
    takenBy: row.assignee,
    statusSince: row.statusSince.toISOString(),
  };
}

/** One request in full, for one of its family. */
export const toDetail = (
  row: RequestRow,
  may: Pick<ClientRequestDetail, "canReply" | "canWithdraw">,
): ClientRequestDetail => ({ ...toRequest(row), description: row.description, ...may });

/** One request for the team. */
export const toStaffRequest = (row: RequestRow): StaffClientRequest => ({
  ...toRequest(row),
  wedding: row.project,
  description: row.description,
  respondedBy: row.respondedBy,
  respondedAt: row.respondedAt?.toISOString() ?? null,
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
