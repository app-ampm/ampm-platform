import { Injectable } from "@nestjs/common";
import { errors, isLiveHotelInfoRequestStatus, type HotelInfoRequestDetail } from "@ampm/core";

import { type Principal, staffId } from "../../policy/principal.types.js";
import { HotelInfoRequestContributorsRepository } from "./hotel-info-request-contributors.repository.js";
import { HotelInfoRequestJournal, staffActor } from "./hotel-info-request-journal.js";
import { HotelInfoRequestReader, NO_SUCH_REQUEST } from "./hotel-info-request-reader.js";
import { HotelInfoRequestsRepository } from "./hotel-info-requests.repository.js";

/** The answer for a person who is not on the request. */
const NO_SUCH_PERSON = "No such contributor on this request";

/**
 * Removing a contributor from a request, as a member of staff (plan §4.3; permission-matrix §5.3,
 * `hotels.info_requests.update`): under the request's row lock it marks the person removed — freeing their
 * place among the request's people — ends the sessions that carried them, and records a `person_removed`
 * event and its audit, all in one transaction. The request must still be live; a closed (terminal) one is
 * answered 409. Only the removal is recorded: the person's submitted answers stay as their revision holds
 * them, for the later merge.
 */
@Injectable()
export class HotelInfoRequestContributorsService {
  constructor(
    private readonly requests: HotelInfoRequestsRepository,
    private readonly contributors: HotelInfoRequestContributorsRepository,
    private readonly journal: HotelInfoRequestJournal,
    private readonly reader: HotelInfoRequestReader,
  ) {}

  async remove(
    requestId: string,
    personId: string,
    principal: Principal,
  ): Promise<HotelInfoRequestDetail> {
    const by = staffId(principal);
    await this.requests.transaction(async (tx) => {
      const request = await this.requests.lockById(requestId, tx);
      if (!request) throw errors.notFound(NO_SUCH_REQUEST);
      if (!isLiveHotelInfoRequestStatus(request.status)) {
        throw errors.conflict("A closed request's contributors cannot be changed");
      }
      const person = await this.contributors.findOnRequest(requestId, personId, tx);
      if (!person) throw errors.notFound(NO_SUCH_PERSON);
      if (person.removedAt !== null) throw errors.conflict("This contributor was already removed");
      const at = new Date();
      await this.contributors.remove(personId, by, at, tx);
      const sessions = await this.contributors.openSessionsOf(personId, tx);
      await this.contributors.endSessions(sessions, at, tx);
      await this.journal.event(
        {
          requestId,
          eventType: "person_removed",
          actor: staffActor(principal),
          at,
          detail: { personId },
        },
        tx,
      );
      await this.journal.record(
        requestId,
        { action: "update", after: { removedPersonId: personId } },
        tx,
      );
    });
    return this.reader.detail(requestId, principal);
  }
}
