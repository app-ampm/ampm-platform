import { afterEach, describe, expect, it, vi } from "vitest";

import { useAddGuestImport, useGuestImportCheck, useReadGuestFile } from "./use-guest-import";

/* A family's file: what is sent of it, and what is read again once its guests are on the list (TW-58, D-360). */

const WEDDING = "0192f1a0-0000-7000-8000-0000000d0001";
const FILE = "0192f1a0-0000-7000-8000-0000000d0009";
const AT = `/projects-admin/weddings/${WEDDING}`;
const IMPORTS = `${AT}/guest-imports`;
const PLAN = { columns: [{ index: 0, field: "name" as const }], side: "groom" as const };

const seen = vi.hoisted(() => ({
  options: null as unknown,
  again: [] as unknown[],
  request: vi.fn(async () => ({})),
  upload: vi.fn(async () => ({})),
}));

vi.mock("@tanstack/react-query", () => {
  const keep = (options: unknown) => {
    seen.options = options;
    return {};
  };
  const invalidateQueries = ({ queryKey }: { queryKey: unknown }) => seen.again.push(queryKey);
  return { useQuery: keep, useMutation: keep, useQueryClient: () => ({ invalidateQueries }) };
});
vi.mock("../provider", () => ({
  useApiClient: () => ({ request: seen.request, upload: seen.upload }),
}));

/** What the hook just called handed to TanStack. */
const optionsOf = <Options>(_called: unknown): Options => seen.options as Options;

interface Mutation {
  readonly mutationFn: (given: unknown) => Promise<unknown>;
  readonly onSettled?: () => void;
}
interface Query {
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly enabled: boolean;
  readonly placeholderData: (before: unknown, query?: object) => unknown;
}

afterEach(() => {
  seen.again.length = 0;
  vi.clearAllMocks();
});

describe("a family's file", () => {
  it.each([
    [undefined, IMPORTS],
    [2, `${IMPORTS}?sheet=2`],
  ])("is sent as it is, for sheet %s", async (sheet, at) => {
    const { mutationFn } = optionsOf<Mutation>(useReadGuestFile(WEDDING));
    await mutationFn({ file: "bytes", sheet });
    const sent = { body: "bytes", contentType: "application/octet-stream" };
    expect(seen.upload).toHaveBeenCalledWith(at, expect.objectContaining(sent));
  });

  const useCheck = (importId: string | undefined, plan: typeof PLAN | null) =>
    optionsOf<Query>(useGuestImportCheck({ projectId: WEDDING, importId, plan }));

  it("is checked by its plan, once there is one of each", async () => {
    expect(useCheck(undefined, PLAN).enabled).toBe(false);
    expect(useCheck(FILE, null).enabled).toBe(false);
    const { enabled, queryFn } = useCheck(FILE, PLAN);
    expect(enabled).toBe(true);
    await queryFn({});
    const sent = expect.objectContaining({ method: "POST", body: PLAN });
    expect(seen.request).toHaveBeenCalledWith(`${IMPORTS}/${FILE}/check`, sent);
  });

  it("keeps the last count of the same file while it is counted again, and never another's", () => {
    const { placeholderData } = useCheck(FILE, PLAN);
    expect(placeholderData("before", { queryKey: ["check", WEDDING, FILE] })).toBe("before");
    expect(placeholderData("before", { queryKey: ["check", WEDDING, "other"] })).toBeUndefined();
    expect(placeholderData(undefined)).toBeUndefined();
  });

  it("is added by the same plan, and the guests are read again whatever came of it", async () => {
    const { mutationFn, onSettled } = optionsOf<Mutation>(useAddGuestImport(WEDDING));
    await mutationFn({ importId: FILE, plan: PLAN });
    const sent = expect.objectContaining({ method: "POST", body: PLAN });
    expect(seen.request).toHaveBeenCalledWith(`${IMPORTS}/${FILE}/add`, sent);
    onSettled?.();
    expect(seen.again).toEqual([
      ["projects-admin", "weddings", WEDDING, "households"],
      ["guests-admin", "guests"],
      ["projects-admin", "weddings", WEDDING, "rooms"],
    ]);
  });
});
