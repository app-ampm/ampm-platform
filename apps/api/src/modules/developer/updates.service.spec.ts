import { errors, isAppError, type StartUpdateJob } from "@ampm/core";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PrismaService } from "../../db/prisma.service.js";
import type { Env } from "../../env.js";
import type { AuditService } from "../../policy/audit.service.js";
import type { Principal } from "../../policy/principal.types.js";
import type { CodeAgain } from "../auth/code-again.service.js";
import { REPORT } from "../../../test/server-report.js";
import type { DeveloperNotices } from "./developer-notices.js";
import type { UpdatesRepository } from "./updates.repository.js";
import { UpdatesService } from "./updates.service.js";

const SUPER_ADMIN = { type: "staff", userId: "u", roles: ["SA"] } as unknown as Principal;
const RELEASE: StartUpdateJob = { kind: "release", commit: "b".repeat(40), code: "123456" };

/** The authenticator code before one of the page's jobs (D-437): what is used up, and when. */
describe("asking the server's helper for a job", () => {
  const did: string[] = [];
  const codeAgain = {
    isAsked: () => true,
    match: vi.fn(async () => 7),
    spend: vi.fn(async (_userId: string, step: number | null) => void did.push(`spent ${step}`)),
  };
  const updateStarted = vi.fn(async () => undefined);
  let checks: string;
  const repo = {
    lapse: async () => undefined,
    jobs: async () => [],
    report: async () => ({
      ...{ reportJson: { ...REPORT, checks }, reportedAt: new Date(), seenAt: new Date() },
    }),
    ask: vi.fn(async ({ kind }: { kind: string }) => {
      did.push(`asked ${kind}`);
      return { id: "job" };
    }),
  };
  const service = new UpdatesService(
    {} as Env,
    { $transaction: (work: (tx: object) => unknown) => work({}) } as unknown as PrismaService,
    repo as unknown as UpdatesRepository,
    codeAgain as unknown as CodeAgain,
    { record: async () => undefined } as unknown as AuditService,
    { updateStarted } as unknown as DeveloperNotices,
  );
  const refusal = (body: StartUpdateJob) =>
    service.start(body, SUPER_ADMIN).then(
      () => null,
      (error: unknown) => (isAppError(error) ? error.code : error),
    );

  beforeEach(() => {
    did.length = 0;
    checks = "passed";
    vi.clearAllMocks();
  });

  it("uses the code up before the job is written down, which never holds it", async () => {
    expect((await service.start(RELEASE, SUPER_ADMIN)).asksForCode).toBe(true);
    expect(codeAgain.match).toHaveBeenCalledWith("u", "123456");
    expect(did).toEqual(["spent 7", "asked release"]);
    expect(JSON.stringify(repo.ask.mock.calls)).not.toContain("123456");
    expect(updateStarted).toHaveBeenCalledExactlyOnceWith("job", "u");
  });

  it("starts nothing without a right code, and says only that", async () => {
    codeAgain.match.mockRejectedValueOnce(errors.validation([{ path: "code", message: "No" }]));
    checks = "failed";
    expect(await refusal(RELEASE)).toBe("validation_failed");
    expect(did).toEqual([]);
  });

  it("leaves the code good when the job can't start", async () => {
    checks = "running";
    expect(await refusal(RELEASE)).toBe("conflict");
    expect(did).toEqual([]);
    expect(updateStarted).not.toHaveBeenCalled();
  });
});
