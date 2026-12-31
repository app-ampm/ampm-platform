import { isAppError } from "@ampm/core";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AppLogger } from "../../common/logger.service.js";
import type { Env } from "../../env.js";
import { KeyRing } from "../../identity/key-ring.js";
import { SecretBox } from "../../identity/secret-box.js";
import type { SignInKeys } from "../../identity/sign-in-keys.js";
import { generateTotpSecret, stepAt, totpAt } from "../../identity/totp.js";
import type { AuditService } from "../../policy/audit.service.js";
import type { SessionService } from "../../policy/session.service.js";
import { CodeAgain } from "./code-again.service.js";
import type { CredentialsRepository } from "./credentials.repository.js";

const NOW = new Date("2027-01-10T06:00:00Z");
const box = new SecretBox(KeyRing.of(Buffer.alloc(32, 7)));
const secret = generateTotpSecret();
const rightCode = totpAt(secret, stepAt(NOW));

/** The sign-in's own count of wrong codes, and the last step that was used. */
function account() {
  const user = {
    status: "active",
    totpSecretEnc: box.seal(secret),
    totpLastStep: null as number | null,
  };
  let failed = 0;
  return {
    findById: vi.fn(async () => user),
    recordCodeFailure: vi.fn(async () => (failed += 1) === 20),
    clearCodeFailures: vi.fn(async () => undefined),
    claimStep: vi.fn(async (_id: string, step: number) => {
      if (user.totpLastStep !== null && user.totpLastStep >= step) return false;
      user.totpLastStep = step;
      return true;
    }),
  };
}

describe("the authenticator code, asked for once more (D-436)", () => {
  const sessions = { revokeAllForUser: vi.fn(async () => undefined) };
  const audit = { record: vi.fn(async () => undefined) };
  let credentials: ReturnType<typeof account>;

  const codeAgain = (provider: Env["IDENTITY_PROVIDER"] = "ampm") =>
    new CodeAgain(
      { IDENTITY_PROVIDER: provider } as Env,
      { box } as unknown as SignInKeys,
      credentials as unknown as CredentialsRepository,
      sessions as unknown as SessionService,
      audit as unknown as AuditService,
      { warn: vi.fn() } as unknown as AppLogger,
    );
  const refusal = async (work: Promise<unknown>) => {
    const error: unknown = await work.then(
      () => null,
      (caught: unknown) => caught,
    );
    return isAppError(error) ? `${error.code} ${error.details?.[0]?.path}` : error;
  };

  beforeEach(() => {
    credentials = account();
    vi.clearAllMocks();
  });

  it("takes the code of the moment, for one change alone", async () => {
    const step = await codeAgain().match("u", rightCode, NOW);
    await codeAgain().spend("u", step);
    expect(credentials.clearCodeFailures).toHaveBeenCalledOnce();
    expect(await refusal(codeAgain().spend("u", step))).toBe("validation_failed code");
    expect(await refusal(codeAgain().match("u", rightCode, NOW))).toBe("validation_failed code");
  });

  it("asks for one that is missing without counting it, and counts a wrong one", async () => {
    expect(await refusal(codeAgain().match("u", undefined, NOW))).toBe("validation_failed code");
    expect(credentials.recordCodeFailure).not.toHaveBeenCalled();
    const wrong = rightCode === "000000" ? "000001" : "000000";
    expect(await refusal(codeAgain().match("u", wrong, NOW))).toBe("validation_failed code");
    expect(credentials.recordCodeFailure).toHaveBeenCalledOnce();
    expect(sessions.revokeAllForUser).not.toHaveBeenCalled();
  });

  it("locks the account at the twentieth wrong one in a row, as the sign-in does", async () => {
    const wrong = rightCode === "000000" ? "000001" : "000000";
    for (let i = 0; i < 20; i += 1) await refusal(codeAgain().match("u", wrong, NOW));
    expect(sessions.revokeAllForUser).toHaveBeenCalledExactlyOnceWith("u", "too_many_wrong_codes");
    expect(audit.record).toHaveBeenCalledOnce();
  });

  it("asks for none under the local sign-in of development, which has none", async () => {
    expect(codeAgain("local").isAsked()).toBe(false);
    expect(await codeAgain("local").match("u", undefined, NOW)).toBeNull();
    await codeAgain("local").spend("u", null);
    expect(credentials.claimStep).not.toHaveBeenCalled();
  });
});
