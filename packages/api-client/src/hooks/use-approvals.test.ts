import { afterEach, describe, expect, it, vi } from "vitest";

import { APPROVALS_QUERY_KEY, CLIENT_APPROVALS_QUERY_KEY } from "./approval-keys";
import { approvalsSearch } from "./approvals-search";
import {
  useAddApprovalEvidence,
  useApproval,
  useApprovalEvidenceLink,
  useApprovals,
  useProposalApproval,
  useRecordApprovalAnswer,
  useUpdateApproval,
} from "./use-approvals";
import {
  useClientApproval,
  useClientApprovalCounts,
  useClientApprovals,
  useDecideApproval,
} from "./use-client-approvals";
import { useDecideHotelProposal } from "./use-decide-hotel-proposal";
import { useReviseProposal, useShareProposal } from "./use-staff-proposals";
import { useRemindFamily, useWeddingApprovalStanding } from "./use-wedding-approvals";

/* Approvals (D-317): what is asked for, what is sent, what is kept, and what is read again after. */

const ID = "0192f1a0-0000-7000-8000-0000000e0001";
const PROPOSAL = "0192f1a0-0000-7000-8000-0000000e0002";
const ENQUIRY = "0192f1a0-0000-7000-8000-0000000e0003";
const DOCUMENT = "0192f1a0-0000-7000-8000-0000000e0004";
const APPROVAL = { id: ID, recordId: PROPOSAL };
const WEDDING = "0192f1a0-0000-7000-8000-0000000e0005";
const TEAM = "/approvals-admin/approvals";
const TOGETHER = `/approvals-admin/weddings/${WEDDING}`;

interface Mutation {
  readonly mutationFn: (given?: unknown) => Promise<unknown>;
  readonly onSuccess: (answer: unknown) => void;
  readonly onSettled: () => void;
}
interface Query {
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly enabled?: boolean;
}

const seen = vi.hoisted(() => ({
  mutation: null as unknown,
  query: null as unknown,
  invalidated: [] as unknown[],
  cached: [] as unknown[],
  answer: {} as unknown,
  sent: [] as unknown[][],
  asked: [] as string[],
}));

vi.mock("@tanstack/react-query", () => {
  const read = (options: unknown) => {
    seen.query = options;
    return {};
  };
  return {
    useQuery: read,
    useInfiniteQuery: read,
    useMutation: (options: unknown) => {
      seen.mutation = options;
      return {};
    },
    useQueryClient: () => ({
      invalidateQueries: ({ queryKey }: { queryKey: unknown }) => seen.invalidated.push(queryKey),
      setQueryData: (...set: unknown[]) => seen.cached.push(set),
      // No list has been read yet; what an answer does to one that has is `approval-lists.test.ts`.
      getQueryCache: () => ({ findAll: () => [] }),
    }),
  };
});
vi.mock("../provider", () => {
  const send = async (path: string, options: object) => {
    const { schema: _schema, ...rest } = options as { schema: unknown };
    seen.sent.push([path, rest]);
    return seen.answer;
  };
  return {
    useApiClient: () => ({
      request: send,
      upload: send,
      get: async (path: string) => {
        seen.asked.push(path);
        return seen.answer;
      },
      mediaUrl: (url: string) => `https://api.test${url}`,
    }),
  };
});

function useMutationOf(useHook: () => unknown): Mutation {
  useHook();
  return seen.mutation as Mutation;
}
function useQueryOf(useHook: () => unknown): Query {
  useHook();
  return seen.query as Query;
}

afterEach(() => {
  Object.assign(seen, { invalidated: [], cached: [], answer: {}, sent: [], asked: [] });
});

describe("reading approvals", () => {
  it("names only what was asked for, and the page it is on", () => {
    expect(approvalsSearch({})).toBe("");
    expect(approvalsSearch({ state: "waiting", projectId: ENQUIRY }, ID)).toBe(
      `?state=waiting&projectId=${ENQUIRY}&cursor=${ID}`,
    );
  });

  it.each([
    ["the team's list", () => useApprovals({ state: "waiting" }), `${TEAM}?state=waiting`],
    ["one of the team's", () => useApproval(ID), `${TEAM}/${ID}`],
    ["a wedding's together", () => useWeddingApprovalStanding(WEDDING), TOGETHER],
    [
      "a proposal's",
      () => useProposalApproval(PROPOSAL),
      `/consultancy-admin/proposals/${PROPOSAL}/approval`,
    ],
  ])("asks for %s under the team's one key", async (_what, useHook, path) => {
    const { queryKey, queryFn } = useQueryOf(useHook);
    await queryFn({});
    expect(seen.asked).toEqual([path]);
    expect(queryKey.slice(0, 2)).toEqual([...APPROVALS_QUERY_KEY]);
  });

  it.each([
    ["list", () => useClientApprovals({ state: "settled" }), "/approvals?state=settled"],
    ["one", () => useClientApproval(ID), `/approvals/${ID}`],
    ["counts", () => useClientApprovalCounts(), "/approvals/counts"],
  ])("asks for the family's own (%s) under theirs", async (_what, useHook, path) => {
    const { queryKey, queryFn } = useQueryOf(useHook);
    await queryFn({});
    expect(seen.asked).toEqual([path]);
    expect(queryKey[0]).toBe(CLIENT_APPROVALS_QUERY_KEY[0]);
  });

  it("answers null for a proposal that needs none, and asks nothing when told not to", async () => {
    const { queryFn } = useQueryOf(() => useProposalApproval(PROPOSAL));
    seen.answer = { approval: null };
    expect(await queryFn({})).toBeNull();
    const off = useQueryOf(() => useProposalApproval(PROPOSAL, { enabled: false }));
    expect(off.enabled).toBe(false);
  });
});

describe("writing to an approval", () => {
  it("reminds a wedding's family of all of it at once, and reads the team's approvals again", async () => {
    const { mutationFn, onSettled } = useMutationOf(() => useRemindFamily(WEDDING));
    await mutationFn();
    expect(seen.sent).toEqual([[`${TOGETHER}/reminder`, { method: "POST" }]]);
    onSettled();
    expect(seen.invalidated).toEqual([APPROVALS_QUERY_KEY]);
  });

  const day = { answerBy: "2027-01-20" };
  const said = { approverUserId: ID, decision: "approved" as const, comment: "She called" };
  const change = { decision: "revision_requested" as const, comment: "Ten rooms fewer" };

  it.each([
    ["the day it is due", () => useUpdateApproval(APPROVAL), day, "PATCH", `${TEAM}/${ID}`],
    [
      "an answer written down",
      () => useRecordApprovalAnswer(APPROVAL),
      said,
      "POST",
      `${TEAM}/${ID}/decision`,
    ],
    [
      "the family's own answer",
      () => useDecideApproval(APPROVAL),
      change,
      "POST",
      `/approvals/${ID}/decision`,
    ],
  ])("sends %s and keeps what comes back", async (_what, useHook, body, method, path) => {
    seen.answer = { id: ID, status: "submitted", wedding: { id: WEDDING } };
    const { mutationFn, onSuccess } = useMutationOf(useHook);
    const answer = await mutationFn(body);
    expect(seen.sent).toEqual([[path, { method, body }]]);
    onSuccess(answer);
    expect(seen.cached[0]).toEqual([expect.arrayContaining([ID]), answer]);
  });

  it("reads the proposal, its enquiry and its comments again, after a refusal too", () => {
    useMutationOf(() => useRecordApprovalAnswer(APPROVAL)).onSettled();
    expect(seen.invalidated).toEqual([
      APPROVALS_QUERY_KEY,
      ["consultancy-admin", "proposals"],
      ["proposal-comments", "staff", PROPOSAL],
      ["projects-admin", "weddings"],
      ["consultancy-admin", "enquiries"],
      ["dashboard"],
    ]);
    seen.invalidated = [];
    useMutationOf(() => useDecideApproval(APPROVAL)).onSettled();
    expect(seen.invalidated).toEqual([
      CLIENT_APPROVALS_QUERY_KEY,
      ["consultancy", "enquiries"],
      ["projects", "weddings"],
      ["consultancy", "proposals", PROPOSAL],
      ["proposal-comments", "client", PROPOSAL],
    ]);
  });
});

describe("the message kept with an approval", () => {
  it("goes up as it is, and is opened through a link of the API's own", async () => {
    const file = "a letter";
    await useMutationOf(() => useAddApprovalEvidence(ID)).mutationFn({ file });
    const contentType = "application/octet-stream";
    expect(seen.sent).toEqual([[`${TEAM}/${ID}/evidence`, { body: file, contentType }]]);
    seen.answer = { url: "/documents/link/abc", expiresAt: "2027-01-01T00:00:00.000Z" };
    const link = await useMutationOf(() => useApprovalEvidenceLink(ID)).mutationFn(DOCUMENT);
    expect(seen.sent[1]?.[0]).toBe(`${TEAM}/${ID}/evidence/${DOCUMENT}/link`);
    expect(link).toMatchObject({ url: "https://api.test/documents/link/abc" });
  });
});

describe("a proposal that moves its approval", () => {
  it("is shared with a day to answer by, or with nothing at all, as before", async () => {
    const { mutationFn, onSuccess } = useMutationOf(() => useShareProposal(PROPOSAL, ENQUIRY));
    await mutationFn({ answerBy: "2027-01-20" });
    await mutationFn(undefined);
    const path = `/consultancy-admin/proposals/${PROPOSAL}/share`;
    expect(seen.sent).toEqual([
      [path, { method: "POST", body: { answerBy: "2027-01-20" } }],
      [path, { method: "POST" }],
    ]);
    onSuccess({});
    expect(seen.invalidated).toContainEqual(APPROVALS_QUERY_KEY);
  });

  it("has the approval read again when it is revised, and when the family answers it", () => {
    useMutationOf(() => useReviseProposal(PROPOSAL, ENQUIRY)).onSuccess({});
    expect(seen.invalidated).toContainEqual(APPROVALS_QUERY_KEY);
    useMutationOf(() => useDecideHotelProposal(PROPOSAL, ENQUIRY)).onSuccess({});
    expect(seen.invalidated).toContainEqual(CLIENT_APPROVALS_QUERY_KEY);
  });
});
