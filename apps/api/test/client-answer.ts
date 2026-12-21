import type { INestApplication } from "@nestjs/common";
import request from "supertest";

/** The enquiry as the portal reads it. */
async function clientEnquiry(app: INestApplication, enquiryId: string, authorization: string) {
  const res = await request(app.getHttpServer())
    .get(`/consultancy/enquiries/${enquiryId}`)
    .set("authorization", authorization)
    .expect(200);
  return res.body.data;
}

/**
 * What the client's own request says they answered on its latest shared proposal (D-250), read as the
 * portal reads it.
 *
 * @example
 * expect(await clientAnswer(app, enquiryId, auth(token))).toBe("accepted");
 */
export async function clientAnswer(
  app: INestApplication,
  enquiryId: string,
  authorization: string,
): Promise<unknown> {
  return (await clientEnquiry(app, enquiryId, authorization)).proposalAnswer;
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
