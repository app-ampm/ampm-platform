import { QueryClient, skipToken } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

import type { ApiClient, RequestOptions } from "../client";
import {
  forgetRsvp,
  RSVP_HOUSEHOLD_QUERY_KEY,
  rsvpCalls,
  rsvpHouseholdQueryOptions,
} from "./use-rsvp";

/* A guest's calls (D-364): anonymous until a household is found, then with the guest's own session. */

const LINK = `rvl_${"a".repeat(43)}`;
const SESSION = `rvs_${"b".repeat(43)}`;
const CLAIM = { name: "Rohan Kapoor", phone: "98200 14522", botToken: "pass" };
const REPLY = { sendId: "0192f1a0-0000-7000-8000-0000000000aa", noticeVersion: "1", guests: [] };

function client() {
  const request = vi.fn(async (_path: string, _options?: RequestOptions<unknown>) => ({}));
  return { request, api: { request } as unknown as ApiClient };
}

describe("rsvpCalls", () => {
  it("sends the link in the body, with no token of the client’s own", async () => {
    const { api, request } = client();
    const calls = rsvpCalls(api);
    await calls.open({ token: LINK });
    await calls.start({ token: LINK });
    await calls.find({ token: LINK, ...CLAIM });
    await calls.enter({ token: LINK, ticket: "v1.x", code: "123456" });
    await calls.noCode({ token: LINK, ticket: "v1.x" });
    await calls.newLink({ token: LINK, ...CLAIM });
    expect(request.mock.calls.map(([path]) => path)).toEqual([
      "/rsvp/open",
      "/rsvp/start",
      "/rsvp/find",
      "/rsvp/code",
      "/rsvp/no-code",
      "/rsvp/new-link",
    ]);
    for (const [path, options] of request.mock.calls) {
      expect(path).not.toContain(LINK);
      expect(options).toMatchObject({ method: "POST", anonymous: true, body: { token: LINK } });
      expect(options).not.toHaveProperty("accessToken");
    }
  });

  it("sends the guest’s session as the Bearer from then on, never in a body", async () => {
    const { api, request } = client();
    const calls = rsvpCalls(api);
    await calls.confirm(SESSION);
    await calls.notUs({ sessionToken: SESSION, body: CLAIM });
    await calls.ask({ sessionToken: SESSION, body: { message: "A question", answerBy: "call" } });
    await calls.file({ sessionToken: SESSION, body: { as: "pdf" } });
    await calls.reply({ sessionToken: SESSION, body: REPLY });
    await calls.travel({ sessionToken: SESSION, body: { stay: { needsRoom: "no" } } });
    await calls.household(SESSION);
    expect(request.mock.calls.map(([path]) => path)).toEqual([
      "/rsvp/confirm",
      "/rsvp/not-us",
      "/rsvp/ask",
      "/rsvp/files",
      "/rsvp/reply",
      "/rsvp/travel",
      "/rsvp/household",
    ]);
    for (const [, options] of request.mock.calls) {
      expect(options).toMatchObject({ accessToken: SESSION });
      expect(JSON.stringify(options?.body ?? {})).not.toContain(SESSION);
    }
  });
});

describe("an identity document", () => {
  it("says what it is, then sends its picture to the id that answered, with the guest’s session", async () => {
    const id = "0192f1a0-0000-7000-8000-0000000000d1";
    const request = vi.fn(async () => ({ id }));
    const upload = vi.fn(async (_path: string, _options: unknown) => ({ name: "The Kapoors" }));
    const calls = rsvpCalls({ request, upload } as unknown as ApiClient);
    const file = new Blob(["a picture"]);
    const document = { kind: "passport", otherName: null, reference: "A123" };
    const rest = { issuingCountry: null, expiresOn: null, hasConsent: true as const };
    const body = { guestId: id, noticeVersion: "1", document: { ...document, ...rest } };
    const answer = await calls.identity({ sessionToken: SESSION, body, file });
    expect(answer).toEqual({ name: "The Kapoors" });
    const started = { method: "POST", body, accessToken: SESSION };
    expect(request).toHaveBeenCalledWith("/rsvp/identity", expect.objectContaining(started));
    expect(upload).toHaveBeenCalledWith(
      `/rsvp/identity/${id}/file`,
      expect.objectContaining({ body: file, accessToken: SESSION }),
    );
  });
});

describe("the household", () => {
  it("is not asked for before somebody said it is theirs", () => {
    const options = rsvpHouseholdQueryOptions(client().api, null);
    expect(options.enabled).toBe(false);
    expect(options.queryFn).toBe(skipToken);
  });

  it("is forgotten with every call and what it sent, and nothing else is", async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(RSVP_HOUSEHOLD_QUERY_KEY, { name: "The Kapoor household" });
    queryClient.setQueryData(["hotels"], []);
    const calls = queryClient.getMutationCache();
    calls.build(queryClient, { mutationKey: ["rsvp", "call", "find"] });
    calls.build(queryClient, { mutationKey: ["leads"] });
    forgetRsvp(queryClient);
    expect(queryClient.getQueryData(RSVP_HOUSEHOLD_QUERY_KEY)).toBeUndefined();
    expect(queryClient.getQueryData(["hotels"])).toEqual([]);
    expect(calls.getAll().map(({ options }) => options.mutationKey)).toEqual([["leads"]]);
  });
});
