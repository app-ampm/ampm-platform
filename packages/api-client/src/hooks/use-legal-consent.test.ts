import type { LegalConsentStatus } from "@ampm/core";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  LEGAL_CONSENT_QUERY_KEY,
  useAcceptLegalConsent,
  useLegalConsent,
} from "./use-legal-consent";

interface MutationOptions {
  readonly mutationFn: (variables: unknown) => Promise<unknown>;
  readonly onSuccess: (data: LegalConsentStatus) => void;
  readonly onError: () => void;
}

/** What the hook handed to useMutation, the requests it made and the cache writes. */
const seen = vi.hoisted(() => ({
  options: null as MutationOptions | null,
  query: null as { queryFn: (asked: object) => Promise<unknown>; retry?: boolean } | null,
  held: undefined as object | undefined,
  requests: [] as { path: string; options: Record<string, unknown> }[],
  setData: vi.fn(),
  invalidate: vi.fn(),
}));

vi.mock("@tanstack/react-query", () => ({
  useMutation: (options: MutationOptions) => {
    seen.options = options;
    return {};
  },
  useQuery: (query: NonNullable<typeof seen.query>) => {
    seen.query = query;
    return {};
  },
  useQueryClient: () => ({ setQueryData: seen.setData, invalidateQueries: seen.invalidate }),
}));

vi.mock("../provider", () => ({
  useApiClient: () => ({
    held: seen.held,
    request: (path: string, options: Record<string, unknown>) => {
      seen.requests.push({ path, options });
      return Promise.resolve(null);
    },
  }),
}));

const ACCEPTED: LegalConsentStatus = {
  privacyVersion: "2026-10",
  termsVersion: "2026-10",
  acceptedPrivacyVersion: "2026-10",
  acceptedTermsVersion: "2026-10",
  required: false,
};

describe("useLegalConsent", () => {
  function useAskedWith(held: object | undefined) {
    seen.held = held;
    useLegalConsent();
    return seen.query?.queryFn({});
  }

  it("waits only a little on a phone that works without a signal, for the whole app waits with it", async () => {
    seen.requests.length = 0;
    await useAskedWith(undefined);
    await useAskedWith({});
    const [browser, phone] = seen.requests;
    expect(browser?.options).not.toHaveProperty("patienceMs");
    expect(phone?.options).toMatchObject({ patienceMs: 6_000 });
    expect(seen.query?.retry).toBe(false);
  });
});

describe("useAcceptLegalConsent (D-231)", () => {
  beforeEach(() => {
    seen.options = null;
    seen.requests.length = 0;
    vi.clearAllMocks();
  });

  it("posts the versions shown to the caller's own consent", async () => {
    useAcceptLegalConsent();
    await seen.options?.mutationFn({ privacyVersion: "2026-10", termsVersion: "2026-10" });
    expect(seen.requests).toEqual([
      {
        path: "/me/legal-consent",
        options: expect.objectContaining({
          method: "POST",
          body: { privacyVersion: "2026-10", termsVersion: "2026-10" },
        }),
      },
    ]);
  });

  it("opens a waiting gate at once with the answer, and asks again after a refusal", () => {
    useAcceptLegalConsent();
    seen.options?.onSuccess(ACCEPTED);
    expect(seen.setData).toHaveBeenCalledWith(LEGAL_CONSENT_QUERY_KEY, ACCEPTED);
    seen.options?.onError();
    expect(seen.invalidate).toHaveBeenCalledWith({ queryKey: LEGAL_CONSENT_QUERY_KEY });
  });
});
