import { beforeEach, describe, expect, it, vi } from "vitest";

import { useOpenDemo, useRequestDemo, useSendDemoCodeAgain } from "./use-submit-enquiry";

interface Seen {
  fn: ((variables?: unknown) => Promise<unknown>) | null;
  readonly requests: {
    path: string;
    method: string | undefined;
    anonymous: boolean | undefined;
    body: unknown;
  }[];
}

/** The function each hook handed to React Query, and every request it then made. */
const seen = vi.hoisted((): Seen => ({ fn: null, requests: [] }));

vi.mock("@tanstack/react-query", () => ({
  useMutation: (options: { mutationFn: (variables: unknown) => Promise<unknown> }) => {
    seen.fn = options.mutationFn;
    return {};
  },
}));

vi.mock("../provider", () => ({
  useApiClient: () => ({
    request: (
      path: string,
      { method, anonymous, body }: { method?: string; anonymous?: boolean; body?: unknown },
    ) => {
      seen.requests.push({ path, method, anonymous, body });
      return Promise.resolve(null);
    },
  }),
}));

const REQUEST_ID = "018f0000-0000-7000-8000-000000000001";
const ASKED = { name: "Asha", email: "asha@example.com", replaces: REQUEST_ID };

const HOOKS = [
  { name: "useRequestDemo", hook: useRequestDemo, given: ASKED, path: "", body: ASKED },
  {
    name: "useSendDemoCodeAgain",
    hook: useSendDemoCodeAgain,
    given: REQUEST_ID,
    path: `/${REQUEST_ID}/code`,
    body: undefined,
  },
  {
    name: "useOpenDemo",
    hook: useOpenDemo,
    given: { requestId: REQUEST_ID, code: "123456" },
    path: `/${REQUEST_ID}/verify`,
    body: { code: "123456" },
  },
];

describe("the website's demo hooks (D-442)", () => {
  beforeEach(() => {
    seen.fn = null;
    seen.requests.length = 0;
  });

  it.each(HOOKS)("$name sends what it is given, without a session", async (one) => {
    one.hook();
    await seen.fn?.(one.given);
    expect(seen.requests).toEqual([
      {
        path: `/crm/demo-requests${one.path}`,
        method: "POST",
        anonymous: true,
        body: one.body,
      },
    ]);
  });
});
