import { afterEach, describe, expect, it, vi } from "vitest";

import type { MeResponse, Membership, StaffRoleCode } from "@ampm/core";

import {
  identityAccessOf,
  useAddIdentity,
  useHouseholdIdentity,
  useOpenIdentity,
} from "./use-household-identity";

/* The guests' identity documents as the few who open them do it (P-5, D-392, D-393). */

const WEDDING = "0192f1a0-0000-7000-8000-0000000e0001";
const OTHER = "0192f1a0-0000-7000-8000-0000000e0002";
const HOME = "0192f1a0-0000-7000-8000-0000000e0003";
const GUEST = "0192f1a0-0000-7000-8000-0000000e0004";
const PAPER = "0192f1a0-0000-7000-8000-0000000e0005";
const AT = `/projects-admin/weddings/${WEDDING}`;
const KEY = ["projects-admin", "weddings", WEDDING, "households", HOME, "identity-documents"];

interface Options {
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly mutationFn: (given: unknown) => Promise<unknown>;
  readonly onSettled: () => void;
  readonly onError: () => void;
  readonly gcTime?: number;
}

const seen = vi.hoisted(() => ({
  options: null as unknown,
  again: [] as unknown[],
  asked: [] as unknown[],
  answer: {} as unknown,
}));

vi.mock("@tanstack/react-query", () => {
  const keep = (options: unknown) => {
    seen.options = options;
    return {};
  };
  return {
    useQuery: keep,
    useMutation: keep,
    useQueryClient: () => ({
      invalidateQueries: ({ queryKey }: { queryKey: unknown }) => seen.again.push(queryKey),
    }),
  };
});
vi.mock("../provider", () => {
  const answer = async (path: string, sent: { method?: string; body?: unknown } = {}) => {
    seen.asked.push([sent.method ?? "", path, sent.body]);
    return seen.answer;
  };
  return {
    useApiClient: () => ({
      request: answer,
      upload: answer,
      get: (path: string) => answer(path),
      mediaUrl: (url: string) => `https://api.example.com${url}`,
    }),
  };
});

function useOptionsOf(useHook: () => unknown): Options {
  useHook();
  return seen.options as Options;
}

afterEach(() => {
  seen.again = [];
  seen.asked = [];
  seen.answer = {};
});

const memberOf = (projectId: string, canReadIdentity: boolean): Membership => ({
  ...{ projectId, projectRole: "staff", clientSide: null },
  ...{ canViewFinance: false, canApprove: false, canReadIdentity },
});

const staff = (role: StaffRoleCode, memberships: Membership[]): MeResponse =>
  ({
    principal: { type: "staff", userId: GUEST },
    ...{ roles: [role], customCapabilities: [], memberships },
  }) as unknown as MeResponse;

describe("who opens them", () => {
  const on = (role: StaffRoleCode, canRead: boolean, projectId = WEDDING) =>
    identityAccessOf(staff(role, [memberOf(WEDDING, canRead)]), projectId);

  it("is the Super Admin, whoever was given it for this wedding, and Hospitality at check-in", () => {
    expect(on("SA", false)).toEqual({ canOpen: true, opensAll: true });
    expect(on("RG", true)).toEqual({ canOpen: true, opensAll: true });
    expect(on("HL", false)).toEqual({ canOpen: true, opensAll: false });
  });

  it("is nobody else, and nobody on a wedding they are not on", () => {
    const none = { canOpen: false, opensAll: false };
    for (const role of ["PM", "RG", "CD", "VC", "FA", "SM", "HT"] as const) {
      expect(on(role, false), role).toEqual(none);
    }
    expect(on("PM", true)).toEqual(none);
    expect(on("RG", true, OTHER)).toEqual(none);
    expect(on("HL", false, OTHER)).toEqual(none);
    expect(identityAccessOf(undefined, WEDDING)).toEqual(none);
  });
});

describe("what is asked for", () => {
  it("reads a household's by itself, under the household", async () => {
    const { queryKey, queryFn } = useOptionsOf(() => useHouseholdIdentity(WEDDING, HOME));
    await queryFn({});
    expect(queryKey).toEqual(KEY);
    expect(seen.asked).toEqual([["", `${AT}/households/${HOME}/identity-documents`, undefined]]);
  });

  it("says what a new one is before its picture, and keeps nothing of it", async () => {
    seen.answer = { id: PAPER };
    const add = useOptionsOf(() => useAddIdentity(WEDDING, HOME));
    const document = { kind: "passport", reference: "A123" };
    await add.mutationFn({ guestId: GUEST, document, file: "bytes" });
    expect(seen.asked).toEqual([
      ["POST", `${AT}/guests/${GUEST}/identity-documents`, document],
      ["", `${AT}/identity-documents/${PAPER}/file`, "bytes"],
    ]);
    add.onSettled();
    expect(seen.again).toEqual([KEY]);
    expect(add.gcTime).toBe(0);
  });

  it("opens one with why, and forgets it", async () => {
    seen.answer = { reference: "A123", link: { url: "/media/blob?x=1", expiresAt: "" } };
    const open = useOptionsOf(() => useOpenIdentity(WEDDING, HOME));
    const opened = await open.mutationFn({ documentId: PAPER, reason: "The hotel asked" });
    expect(seen.asked).toEqual([
      ["POST", `${AT}/identity-documents/${PAPER}/open`, { reason: "The hotel asked" }],
    ]);
    expect(opened).toMatchObject({ link: { url: "https://api.example.com/media/blob?x=1" } });
    open.onError();
    expect(seen.again).toEqual([KEY]);
    expect(open.gcTime).toBe(0);
  });
});
