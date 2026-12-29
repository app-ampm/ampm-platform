import express, { type Express } from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";

import { EDGE_HEADER, edgeProxy } from "./edge-proxy.js";

/* Whose word the API takes for where a caller is: its own web server's, and nobody else's. */

const SECRET = "made-up-secret-of-the-web-server-0123456789";
const CALLER = "203.0.113.7";

function appWith(secret: string | undefined, onStranger = vi.fn()): Express {
  const app = express();
  app.set("trust proxy", 1);
  app.use(edgeProxy({ secret, onStranger }));
  app.get("/", ({ ip, protocol, headers }, res) => {
    res.json({ ip, protocol, secret: headers[EDGE_HEADER] ?? null });
  });
  return app;
}
const said = { "x-forwarded-for": CALLER, "x-forwarded-proto": "https" };

describe("edgeProxy", () => {
  it("takes the caller’s address from the web server that has the secret, and passes the secret to nobody", async () => {
    const onStranger = vi.fn();
    const { body } = await request(appWith(SECRET, onStranger))
      .get("/")
      .set({ ...said, [EDGE_HEADER]: SECRET });
    expect(body).toEqual({ ip: CALLER, protocol: "https", secret: null });
    expect(onStranger).not.toHaveBeenCalled();
  });

  it.each([
    ["no secret", {}],
    ["another secret", { [EDGE_HEADER]: `${SECRET}x` }],
    ["an empty one", { [EDGE_HEADER]: "" }],
  ])("goes by the connection for whoever has %s, and says so once", async (_case, header) => {
    const onStranger = vi.fn();
    const app = appWith(SECRET, onStranger);
    for (let at = 0; at < 2; at += 1) {
      const { body } = await request(app)
        .get("/")
        .set({ ...said, ...header });
      expect(body.ip).toMatch(/127\.0\.0\.1|::1/);
      expect(body.protocol).toBe("http");
    }
    expect(onStranger).toHaveBeenCalledOnce();
  });

  it("says nothing of a request that speaks for no other address, such as the health check", async () => {
    const onStranger = vi.fn();
    await request(appWith(SECRET, onStranger)).get("/");
    expect(onStranger).not.toHaveBeenCalled();
  });

  it("believes the counted hops while no secret is set", async () => {
    const { body } = await request(appWith(undefined)).get("/").set(said);
    expect(body.ip).toBe(CALLER);
  });
});
