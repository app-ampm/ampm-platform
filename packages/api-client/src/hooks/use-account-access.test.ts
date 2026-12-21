import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  accountStandingQueryKey,
  useAccountStanding,
  useChangeAccountAccess,
} from "./use-account-access";
import { ACCOUNTS_QUERY_KEY, accountQueryKey } from "./use-accounts";

const ID = "0192f1a0-0000-7000-8000-0000000d0001";

interface Seen {
  enabled: boolean | undefined;
  mutationFn: ((variables: unknown) => unknown) | null;
  onSuccess: (() => void) | null;
  readonly invalidated: unknown[];
  readonly requests: { readonly path: string; readonly body: unknown }[];
}

const seen = vi.hoisted((): Seen => ({
  enabled: undefined,
  mutationFn: null,
  onSuccess: null,
  invalidated: [],
  requests: [],
}));

vi.mock("@tanstack/react-query", () => ({
  useMutation: (options: Pick<Seen, "mutationFn" | "onSuccess">) => {
    seen.mutationFn = options.mutationFn;
    seen.onSuccess = options.onSuccess;
    return {};
  },
  useQuery: (options: Pick<Seen, "enabled">) => {
    seen.enabled = options.enabled;
    return {};
  },
  useQueryClient: () => ({
    invalidateQueries: ({ queryKey }: { queryKey: unknown }) => {
      seen.invalidated.push(queryKey);
    },
  }),
}));

vi.mock("../provider", () => ({
  useApiClient: () => ({
    request: (path: string, options: { body?: unknown }) =>
      void seen.requests.push({ path, body: options.body }),
  }),
}));

beforeEach(() => {
  seen.invalidated.length = 0;
  seen.requests.length = 0;
});

describe("useChangeAccountAccess", () => {
  it("sends the reason to pause and nothing to open, and reads the accounts again", () => {
    useChangeAccountAccess(ID);
    seen.mutationFn?.({ verb: "suspend", reason: "Cheque bounced" });
    seen.mutationFn?.({ verb: "reinstate" });
    expect(seen.requests).toEqual([
      { path: `/crm/accounts/${ID}/suspend`, body: { reason: "Cheque bounced" } },
      { path: `/crm/accounts/${ID}/reinstate`, body: {} },
    ]);
    seen.onSuccess?.();
    expect(seen.invalidated).toEqual([ACCOUNTS_QUERY_KEY]);
  });
});

describe("useAccountStanding", () => {
  it("sits under the account's own key, so a refresh of the account reaches it", () => {
    expect(accountStandingQueryKey(ID).slice(0, 3)).toEqual([...accountQueryKey(ID)]);
  });

  it("asks nothing for a reader who can't pause, or before the account is known", () => {
    useAccountStanding(ID, { enabled: false });
    expect(seen.enabled).toBe(false);
    useAccountStanding("", { enabled: true });
    expect(seen.enabled).toBe(false);
    useAccountStanding(ID, { enabled: true });
    expect(seen.enabled).toBe(true);
  });
});
