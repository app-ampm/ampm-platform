import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { expect } from "vitest";

/** The enquiry as the portal reads it. */
async function clientEnquiry(app: INestApplication, enquiryId: string, authorization: string) {
  const res = await request(app.getHttpServer())
    .get(`/consultancy/enquiries/${enquiryId}`)
    .set("authorization", authorization)
    .expect(200);
  return res.body.data;
}

/** What a client's view says of the offer: what they answered, or the day to answer by. */
interface ClientAnswer {
  readonly proposalAnswer: string | null;
  readonly answerBy: string | null;
}

const answerIn = ({ proposalAnswer, answerBy }: ClientAnswer): ClientAnswer => ({
  proposalAnswer,
  answerBy,
});

/**
 * What the client's own request says of its latest shared proposal, read as the portal reads it: what they
 * answered (D-250), or the day to answer by while it waits for them. The list says the same as the request
 * itself, so the portal can put what waits first without asking for each offer.
 *
 * @example
 * const answer = await clientAnswer(app, enquiryId, auth(token));
 * expect(answer).toEqual({ proposalAnswer: "accepted", answerBy: null });
 */
export async function clientAnswer(
  app: INestApplication,
  enquiryId: string,
  authorization: string,
): Promise<ClientAnswer> {
  const answer = answerIn(await clientEnquiry(app, enquiryId, authorization));
  const list = await request(app.getHttpServer())
    .get("/consultancy/enquiries")
    .set("authorization", authorization)
    .expect(200);
  const listed = list.body.data.items.find(({ id }: { id: string }) => id === enquiryId);
  expect(answerIn(listed)).toEqual(answer);
  return answer;
}

/** What the client reads after asking for changes to a first proposal and accepting the second (D-273). */
export const SECOND_ACCEPTED = [
  "Proposal version 2 accepted",
  "Proposal version 2 is ready to read",
  "Changes asked for on proposal version 1",
  "Proposal version 1 is ready to read",
];

/** What the client reads of the enquiry's history, newest first. */
export async function clientHistory(
  app: INestApplication,
  enquiryId: string,
  authorization: string,
): Promise<(string | null)[]> {
  const { events } = await clientEnquiry(app, enquiryId, authorization);
  return events.map(({ summary }: { summary: string | null }) => summary);
}
