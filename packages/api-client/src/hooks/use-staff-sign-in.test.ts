import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  useActivationConfirm,
  useActivationPassword,
  useForgotPassword,
  useInvitationPreview,
  useResetPassword,
} from "./use-account-setup";
import { useSignIn, useSignInCode, useSignOut } from "./use-staff-sign-in";

interface Seen {
  fn: ((variables?: unknown) => Promise<unknown>) | null;
  readonly requests: {
    path: string;
    anonymous: boolean | undefined;
    accessToken?: string | undefined;
  }[];
  /** What a phone's client has and a browser's hasn't. */
  held: object | undefined;
  readonly bodies: unknown[];
}

interface SentWith {
  readonly anonymous?: boolean;
  readonly accessToken?: string;
  readonly body?: unknown;
}

/** The function each hook handed to React Query, and every request it then made. */
const seen = vi.hoisted((): Seen => ({ fn: null, requests: [], held: undefined, bodies: [] }));

vi.mock("@tanstack/react-query", () => ({
  useMutation: (options: { mutationFn: (variables: unknown) => Promise<unknown> }) => {
    seen.fn = options.mutationFn;
    return {};
  },
  useQuery: (options: { queryFn: () => Promise<unknown> }) => {
    seen.fn = options.queryFn;
    return {};
  },
}));

vi.mock("../provider", () => ({
  useApiClient: () => ({
    held: seen.held,
    request: (path: string, { anonymous, accessToken, body }: SentWith) => {
      seen.bodies.push(body);
      seen.requests.push({ path, anonymous, ...(accessToken ? { accessToken } : {}) });
      return Promise.resolve(null);
    },
  }),
}));

/** The invitation preview takes its token; a named hook keeps the call a hook call (rules-of-hooks). */
function useInvitationPreviewOfToken() {
  return useInvitationPreview("invite-token");
}

const ANONYMOUS_HOOKS = [
  { name: "useSignIn", hook: useSignIn, path: "/auth/sign-in" },
  { name: "useSignInCode", hook: useSignInCode, path: "/auth/sign-in/code" },
  {
    name: "useInvitationPreview",
    hook: useInvitationPreviewOfToken,
    path: "/auth/activation/preview",
  },
  { name: "useActivationPassword", hook: useActivationPassword, path: "/auth/activation/password" },
  { name: "useActivationConfirm", hook: useActivationConfirm, path: "/auth/activation/confirm" },
  { name: "useForgotPassword", hook: useForgotPassword, path: "/auth/password/forgot" },
  { name: "useResetPassword", hook: useResetPassword, path: "/auth/password/reset" },
];

describe("AMPM's own sign-in hooks", () => {
  beforeEach(() => {
    seen.fn = null;
    seen.requests.length = 0;
    seen.bodies.length = 0;
    seen.held = undefined;
  });

  // It lasts longer there (D-415), and a browser says nothing of itself.
  it.each([
    ["the phone app", {}, { isOnPhone: true }],
    ["a browser", undefined, {}],
  ])("says that somebody signs in on %s", async (_where, held, said) => {
    const given = { challenge: "c", code: "123456" };
    seen.held = held;
    useSignInCode();
    await seen.fn?.(given);
    expect(seen.bodies).toEqual([{ ...given, ...said }]);
  });

  // Whoever is signing in is nobody yet: a stale token from an earlier session must never go out.
  it.each(ANONYMOUS_HOOKS)("$name calls its route without the Bearer", async ({ hook, path }) => {
    hook();
    await seen.fn?.({});
    expect(seen.requests).toEqual([{ path, anonymous: true }]);
  });

  it("signs out with the token of the session that ends, which the app holds no more", async () => {
    useSignOut();
    await seen.fn?.({ accessToken: "gone-token" });
    expect(seen.requests).toEqual([
      { path: "/auth/sign-out", anonymous: undefined, accessToken: "gone-token" },
    ]);
  });
});
