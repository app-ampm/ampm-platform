import { afterEach, describe, expect, it, vi } from "vitest";

import { useClientInvitation, useClientInvitations } from "./use-client-invitations";
import {
  useAddInvitationPicture,
  useDeleteInvitationPicture,
  useDeleteInvitationVersion,
  useShareInvitationVersion,
  useStartInvitationVersion,
  useUpdateInvitationPicture,
  useUpdateInvitationVersion,
  useWithdrawInvitationVersion,
} from "./use-invitation-versions";
import {
  useCreateInvitation,
  useDeleteInvitation,
  useInvitation,
  useInvitations,
  useMoveInvitation,
  useUpdateInvitation,
} from "./use-invitations";

/* A wedding's invitations (D-338): where each part lives, and what is kept and read again after a change. */

const PROJECT = "0192f1a0-0000-7000-8000-0000000a0001";
const INVITATION = "0192f1a0-0000-7000-8000-0000000f0001";
const VERSION = "0192f1a0-0000-7000-8000-0000000f0002";
const PICTURE = "0192f1a0-0000-7000-8000-0000000f0003";
const OF = { projectId: PROJECT, invitationId: INVITATION };
const OF_VERSION = { ...OF, versionId: VERSION };
const LIST = `/projects-admin/weddings/${PROJECT}/invitations`;
const ONE = `${LIST}/${INVITATION}`;
const V = `${ONE}/versions/${VERSION}`;
const KEY = ["projects-admin", "weddings", PROJECT, "invitations"];
const THEIRS = `/projects/weddings/${PROJECT}/invitations`;
const THEIR_KEY = ["projects", "weddings", PROJECT, "invitations"];

interface Options {
  readonly mutationFn: (given?: unknown) => Promise<unknown>;
  readonly onSuccess: (answer: unknown) => void;
  readonly onSettled: () => void;
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly enabled: boolean;
  readonly refetchInterval: (query: object) => number | false;
}

const seen = vi.hoisted(() => ({
  options: null as unknown,
  invalidated: [] as unknown[],
  kept: [] as unknown[],
  forgotten: [] as unknown[],
  asked: [] as string[],
  request: vi.fn(async () => ({ id: "0192f1a0-0000-7000-8000-0000000f0003" })),
  upload: vi.fn(async () => ({})),
}));

vi.mock("@tanstack/react-query", () => {
  const keep = (options: unknown) => {
    seen.options = options;
    return {};
  };
  return {
    useQuery: keep,
    useMutation: keep,
    useQueries: keep,
    useQueryClient: () => ({
      invalidateQueries: ({ queryKey }: { queryKey: unknown }) => seen.invalidated.push(queryKey),
      removeQueries: ({ queryKey }: { queryKey: unknown }) => seen.forgotten.push(queryKey),
      setQueryData: (...given: unknown[]) => seen.kept.push(given),
    }),
  };
});
vi.mock("../provider", () => ({
  useApiClient: () => ({
    request: seen.request,
    upload: seen.upload,
    get: async (path: string) => seen.asked.push(path),
  }),
}));

function useOptionsOf(useHook: () => unknown): Options {
  useHook();
  return seen.options as Options;
}

afterEach(() => {
  seen.invalidated = [];
  seen.kept = [];
  seen.forgotten = [];
  seen.asked = [];
  seen.request.mockClear();
  seen.upload.mockClear();
});

describe("what is read", () => {
  it.each([
    ["the team's list", () => useInvitations(PROJECT), LIST, KEY],
    ["one of them", () => useInvitation(OF), ONE, [...KEY, INVITATION]],
    ["the family's list", () => useClientInvitations(PROJECT), THEIRS, THEIR_KEY],
    [
      "one of theirs",
      () => useClientInvitation(OF),
      `${THEIRS}/${INVITATION}`,
      [...THEIR_KEY, INVITATION],
    ],
  ])("asks for %s at its own address, under the wedding's", async (_what, useHook, path, key) => {
    const { queryKey, queryFn } = useOptionsOf(useHook);
    await queryFn({});
    expect(seen.asked).toEqual([path]);
    expect(queryKey).toEqual(key);
  });

  it("asks for nothing its reader may not have, and for no wedding that isn't known yet", () => {
    expect(useOptionsOf(() => useInvitation(OF, { enabled: false })).enabled).toBe(false);
    expect(useOptionsOf(() => useClientInvitations("")).enabled).toBe(false);
    expect(useOptionsOf(() => useClientInvitation({ ...OF, projectId: "" })).enabled).toBe(false);
  });

  it("reads one again by itself while a picture of it is being checked, and not after", () => {
    const { refetchInterval } = useOptionsOf(() => useInvitation(OF));
    const every = (scanStatus: string) =>
      refetchInterval({ state: { data: { versions: [{ pictures: [{ scanStatus }] }] } } });
    expect(every("pending")).toBeGreaterThan(0);
    expect([every("clean"), refetchInterval({ state: {} })]).toEqual([false, false]);
  });
});

describe("what is changed", () => {
  const body = { title: "Invitation suite" };
  const APPROVALS = ["approvals-admin", "approvals"];

  it.each([
    ["begins one", () => useCreateInvitation(PROJECT), "POST", LIST],
    ["changes one", () => useUpdateInvitation(OF), "PATCH", ONE],
    ["starts a version", () => useStartInvitationVersion(OF), "POST", `${ONE}/versions`],
    ["changes a draft's words", () => useUpdateInvitationVersion(OF_VERSION), "PATCH", V],
  ])("%s, keeps what comes back and reads the rest again", async (_what, useHook, method, path) => {
    const { mutationFn, onSuccess, onSettled } = useOptionsOf(useHook);
    await mutationFn(body);
    expect(seen.request).toHaveBeenCalledWith(path, expect.objectContaining({ method, body }));
    const answer = { id: INVITATION };
    onSuccess(answer);
    expect(seen.kept).toEqual([[[...KEY, INVITATION], answer]]);
    onSettled();
    expect(seen.invalidated).toEqual([KEY]);
  });

  it.each([
    ["is shared", () => useShareInvitationVersion(OF_VERSION), {}, `${V}/share`],
    ["is taken back", () => useWithdrawInvitationVersion(OF_VERSION), undefined, `${V}/withdraw`],
    ["is put away", () => useMoveInvitation(OF), "close", `${ONE}/close`],
    ["is brought back", () => useMoveInvitation(OF), "reopen", `${ONE}/reopen`],
  ])("reads the approvals again when one %s", async (_what, useHook, given, path) => {
    const { mutationFn, onSettled } = useOptionsOf(useHook);
    await mutationFn(given);
    expect(seen.request).toHaveBeenCalledWith(path, expect.objectContaining({ method: "POST" }));
    onSettled();
    expect(seen.invalidated).toEqual([KEY, APPROVALS]);
  });

  it("takes a draft off, and one the family never saw, which is then forgotten", async () => {
    await useOptionsOf(() => useDeleteInvitationVersion(OF_VERSION)).mutationFn();
    const { mutationFn, onSuccess } = useOptionsOf(() => useDeleteInvitation(OF));
    await mutationFn();
    onSuccess({ id: INVITATION });
    const DELETE = expect.objectContaining({ method: "DELETE" });
    expect(seen.request.mock.calls).toEqual([
      [V, DELETE],
      [ONE, DELETE],
    ]);
    expect(seen.forgotten).toEqual([[...KEY, INVITATION]]);
  });

  it("keeps its pictures on the version they are of", async () => {
    const said = { mimeType: "image/png" as const, sizeBytes: 5, caption: "The front" };
    await useOptionsOf(() => useAddInvitationPicture(OF_VERSION)).mutationFn({
      ...said,
      file: "bytes",
    });
    expect(seen.upload.mock.calls[0]).toEqual(
      expect.arrayContaining([`${V}/pictures/${PICTURE}/upload`]),
    );
    const change = { pictureId: PICTURE, body: { caption: "The back" } };
    await useOptionsOf(() => useUpdateInvitationPicture(OF_VERSION)).mutationFn(change);
    await useOptionsOf(() => useDeleteInvitationPicture(OF_VERSION)).mutationFn(PICTURE);
    expect(seen.request.mock.calls).toEqual([
      [`${V}/pictures`, expect.objectContaining({ method: "POST", body: said })],
      [`${V}/pictures/${PICTURE}`, expect.objectContaining({ method: "PATCH", body: change.body })],
      [`${V}/pictures/${PICTURE}`, expect.objectContaining({ method: "DELETE" })],
    ]);
  });
});
