import type { INestApplication } from "@nestjs/common";
import request from "supertest";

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
  const res = await request(app.getHttpServer())
    .get(`/consultancy/enquiries/${enquiryId}`)
    .set("authorization", authorization)
    .expect(200);
  return res.body.data.proposalAnswer;
}
