import { createServer, type Server, type Socket } from "node:net";

import { describe, expect, it, onTestFinished } from "vitest";

import type { Env } from "../../../env.js";
import { MAIL_LIMITS, smtpTransport } from "./smtp-transport.js";

/*
 * How long AMPM waits for a mail server that takes the connection and then says nothing, or stops halfway (D-453),
 * against such a server on this machine.
 */

const MESSAGE = {
  from: "AMPM <no-reply@ampm.example>",
  to: "pat@example.com",
  subject: "Your invitation",
  html: "<p>Hello</p>",
  text: "Hello",
};
const SHORT = { connectionTimeout: 150, greetingTimeout: 150, socketTimeout: 150 };

/** A mail server that does with a connection what it is given to do. */
async function mailServer(answer: (socket: Socket) => void): Promise<number> {
  const sockets = new Set<Socket>();
  const server: Server = createServer((socket) => {
    sockets.add(socket);
    socket.on("error", () => undefined);
    answer(socket);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  onTestFinished(() => {
    for (const socket of sockets) socket.destroy();
    server.close();
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("no port");
  return address.port;
}

/** Sends a message there, and answers how the attempt ended and after how long. */
async function attempt(port: number): Promise<{ code: unknown; ms: number }> {
  const env = { SMTP_HOST: "127.0.0.1", SMTP_PORT: port, SMTP_SECURE: false } as Env;
  const from = Date.now();
  const error: unknown = await smtpTransport(env, SHORT)
    .sendMail(MESSAGE)
    .then(() => null)
    .catch((reason: unknown) => reason);
  const code = error && typeof error === "object" && "code" in error ? error.code : null;
  return { code, ms: Date.now() - from };
}

describe("smtpTransport against a mail server that doesn't answer (D-453)", () => {
  it("gives up on one that never says hello", async () => {
    const { code, ms } = await attempt(await mailServer(() => undefined));
    expect(code).toBe("ETIMEDOUT");
    expect(ms).toBeLessThan(2_000);
  });

  it("gives up on one that goes silent in the middle", async () => {
    const port = await mailServer((socket) => socket.write("220 mail.example ESMTP\r\n"));
    const { code, ms } = await attempt(port);
    expect(code).toBe("ETIMEDOUT");
    expect(ms).toBeLessThan(2_000);
  });

  it("waits ten to fifteen seconds for each step of a real one", () => {
    const limits = Object.values(MAIL_LIMITS);
    expect(limits).toHaveLength(4);
    for (const limit of limits) {
      expect(limit).toBeGreaterThanOrEqual(10_000);
      expect(limit).toBeLessThanOrEqual(15_000);
    }
  });
});
