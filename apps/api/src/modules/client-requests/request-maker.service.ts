import { Injectable } from "@nestjs/common";
import { clientRequestTitle, errors, type ClientRequestCreate } from "@ampm/core";
import { weddingRequestTypes } from "@ampm/policy";

import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { weddingAccess } from "../../policy/wedding-state.js";
import type { LockedWedding } from "../projects/wedding-hotels.repository.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { ClientRequestsRepository, type RequestRow } from "./client-requests.repository.js";

/** What somebody of a family asked, and who at AMPM wrote it down for them when they did not send it here. */
export interface AskedFor extends ClientRequestCreate {
  readonly requestedByUserId: string;
  readonly writtenByUserId: string | null;
}

/** Refuses what this wedding no longer takes (permission-matrix §3): one that is over takes calls for help alone. */
function assertTakes(wedding: LockedWedding, asked: AskedFor): void {
  const types = weddingRequestTypes(weddingAccess(wedding, new Date()));
  if (types.includes(asked.requestType)) return;
  const isTheirs = asked.writtenByUserId === null;
  if (types.length > 0) {
    throw errors.conflict(
      isTheirs
        ? "Your wedding is over, so you can only ask AMPM for help here now"
        : "This wedding is over, so it only takes a request for help now",
    );
  }
  throw isTheirs
    ? errors.notFound()
    : errors.conflict("This wedding’s family can’t read it any more");
}

/**
 * Where every request begins, whichever way it came: the family asked in the app, or AMPM wrote it down from a
 * call or from the chat. The wedding is held while its next number is given. Who may do it, and for whom, is
 * decided by the caller, inside whose transaction it runs.
 */
@Injectable()
export class RequestMaker {
  constructor(
    private readonly requests: ClientRequestsRepository,
    private readonly records: WeddingRecords,
    private readonly audit: AuditService,
  ) {}

  async make(asked: AskedFor, tx: Prisma.TransactionClient): Promise<RequestRow> {
    const { projectId, requestType, topic, functionId } = asked;
    assertTakes(await this.records.lock(projectId, tx), asked);
    const title = clientRequestTitle(asked.description);
    const made = await this.requests.create({ ...asked, title }, tx);
    const { number } = made;
    const isWrittenDown =
      asked.writtenByUserId === null ? {} : { writtenDownFor: asked.requestedByUserId };
    const after = { number, requestType, topic, functionId, title, ...isWrittenDown };
    const event = { action: "create", entityType: "client_request", entityId: made.id } as const;
    await this.audit.record({ ...event, projectId, after }, tx);
    return made;
  }
}
