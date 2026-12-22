import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { expect, vi } from "vitest";

import {
  NOTIFICATION_ADAPTERS,
  type NotificationAdapters,
  type NotificationDelivery,
} from "../src/modules/admin/notification/notification.adapter.js";

/**
 * A client's invitation as they get it, for the suites that invite one: read from the email, opened with
 * the code to their mobile. The suite sets `CLIENT_OTP_SCREEN_ECHO`, so activation answers with the code
 * (D-147). `watch` before each test, and restore the mocks after it.
 *
 * @example
 * const invitations = clientInvitations(app);
 * const bearer = await invitations.accept(await invitations.latestTo("kabir@example.com"));
 */
export function clientInvitations(app: NestExpressApplication) {
  let emails: NotificationDelivery[] = [];
  let ipSeq = 0;
  // Sign-in is limited for each address.
  app.set("trust proxy", true);

  const post = (path: string, body: object) =>
    request(app.getHttpServer()).post(path).set("X-Forwarded-For", `10.61.0.${++ipSeq}`).send(body);

  return {
    post,
    watch(): void {
      emails = [];
      const email = app.get<NotificationAdapters>(NOTIFICATION_ADAPTERS).for("email");
      const send = email.send.bind(email);
      vi.spyOn(email, "send").mockImplementation(async (delivery) => {
        emails.push(delivery);
        return send(delivery);
      });
    },
    /** Forgets those sent so far, so the next one is waited for. */
    forget(): void {
      emails.length = 0;
    },
    /** The token the latest invitation to this address carries. */
    async latestTo(address: string): Promise<string> {
      const theirs = () => emails.filter((email) => email.address === address);
      await vi.waitFor(() => expect(theirs().length).toBeGreaterThan(0));
      const url = String(theirs().at(-1)?.variables["activationUrl"]);
      return decodeURIComponent(url.slice(url.indexOf("#token=") + "#token=".length));
    },
    /** Opens it as the person does, and answers with their session. */
    async accept(token: string): Promise<string> {
      const sent = await post("/auth/activation/client/code", { token });
      expect(sent.status).toBe(200);
      const code = sent.body.data.screenCode as string;
      const confirmed = await post("/auth/activation/client/confirm", { token, code });
      expect(confirmed.status).toBe(200);
      return confirmed.body.data.accessToken as string;
    },
  };
}
