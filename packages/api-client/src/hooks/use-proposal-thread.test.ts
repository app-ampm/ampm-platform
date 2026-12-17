import { describe, expect, it, vi } from "vitest";

import {
  proposalPath,
  useAddProposalComment,
  useProposalComments,
  useProposalDocumentLink,
} from "./use-proposal-thread";

/* The proposal's own resources on both sides (CP-10, D-228): its thread and its document link. */

const PROPOSAL_ID = "0192f1a0-0000-7000-8000-0000000a0001";
const COMMENT = {
  id: "0192f1a0-0000-7000-8000-0000000c0001",
  body: "Can the lawn take 150?",
  author: { name: "Rhea", side: "client" },
  createdAt: "2026-12-17T10:00:00.000Z",
};

const seen = vi.hoisted(() => ({
  mutationFn: null as ((input: string) => Promise<unknown>) | null,
  fetchPage: null as ((cursor: string | undefined, signal: AbortSignal) => Promise<unknown>) | null,
  invalidated: [] as unknown[],
  calls: [] as { url: string; method: string; body: string | null }[],
  answer: new Response(null),
}));

vi.mock("@tanstack/react-query", () => ({
  useMutation: (options: { mutationFn: (input: string) => Promise<unknown> }) => {
    seen.mutationFn = options.mutationFn;
    return {};
  },
  useQueryClient: () => ({
    invalidateQueries: (filter: { queryKey: unknown }) => seen.invalidated.push(filter.queryKey),
  }),
}));

vi.mock("./use-cursor-list", () => ({
  useCursorList: (
    _key: unknown,
    fetchPage: (cursor: string | undefined, signal: AbortSignal) => Promise<unknown>,
  ) => {
    seen.fetchPage = fetchPage;
    return {};
  },
}));

vi.mock("../provider", async () => {
  const { createApiClient } = await import("../client");
  const fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const body = typeof init?.body === "string" ? init.body : null;
    seen.calls.push({ url: String(input), method: init?.method ?? "GET", body });
    return Promise.resolve(seen.answer);
  };
  const api = createApiClient({ baseUrl: "http://api.test", fetch });
  return { useApiClient: () => api };
});

const answer = (data: unknown, status = 200) => new Response(JSON.stringify({ data }), { status });

describe("the proposal thread hooks", () => {
  it("puts each side on its own path", () => {
    expect(proposalPath(PROPOSAL_ID, "client")).toBe(`/consultancy/proposals/${PROPOSAL_ID}`);
    expect(proposalPath(PROPOSAL_ID, "staff")).toBe(`/consultancy-admin/proposals/${PROPOSAL_ID}`);
  });

  it("pages the client's thread forward by cursor", async () => {
    seen.calls = [];
    seen.answer = answer({ items: [COMMENT], nextCursor: null });
    useProposalComments(PROPOSAL_ID, "client");
    await expect(seen.fetchPage?.("c-1", new AbortController().signal)).resolves.toEqual({
      items: [COMMENT],
      nextCursor: null,
    });
    expect(seen.calls[0]?.url).toBe(
      `http://api.test/consultancy/proposals/${PROPOSAL_ID}/comments?cursor=c-1`,
    );
  });

  it("posts a staff comment and refreshes that side's thread", async () => {
    seen.calls = [];
    seen.answer = answer({ ...COMMENT, author: { name: "Hotel team", side: "ampm" } }, 201);
    const options = useAddProposalComment(PROPOSAL_ID, "staff");
    expect(options).toEqual({});
    await seen.mutationFn?.("The terrace is included.");
    expect(seen.calls).toEqual([
      {
        url: `http://api.test/consultancy-admin/proposals/${PROPOSAL_ID}/comments`,
        method: "POST",
        body: JSON.stringify({ body: "The terrace is included." }),
      },
    ]);
  });

  it("mints a document link resolved against the API base", async () => {
    seen.calls = [];
    const url = "/documents/links/abc/token";
    seen.answer = answer({ url, expiresAt: "2026-12-17T10:15:00.000Z" }, 201);
    useProposalDocumentLink("client");
    await expect(seen.mutationFn?.(PROPOSAL_ID)).resolves.toEqual({
      url: `http://api.test${url}`,
      expiresAt: "2026-12-17T10:15:00.000Z",
    });
    expect(seen.calls[0]).toMatchObject({
      url: `http://api.test/consultancy/proposals/${PROPOSAL_ID}/document/link`,
      method: "POST",
    });
  });
});
