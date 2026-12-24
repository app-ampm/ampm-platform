import { afterEach, describe, expect, it, vi } from "vitest";

import { useAddWeddingRecords } from "./use-wedding-records";

/* What a client has with AMPM, put on a wedding by hand (D-347): what is sent, and what is read again. */

const PROJECT_ID = "0192f1a0-0000-7000-8000-0000000a0001";

const seen = vi.hoisted(() => ({
  options: null as unknown,
  invalidated: [] as unknown[],
  request: vi.fn(async () => ({})),
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({}),
  useMutation: (options: unknown) => {
    seen.options = options;
    return {};
  },
  useQueryClient: () => ({ invalidateQueries: (filter: unknown) => seen.invalidated.push(filter) }),
}));
vi.mock("../provider", () => ({ useApiClient: () => ({ request: seen.request }) }));

afterEach(() => {
  seen.invalidated = [];
});

describe("useAddWeddingRecords", () => {
  it("sends the choice to the wedding, and reads again every list the records are in", async () => {
    useAddWeddingRecords(PROJECT_ID);
    const { mutationFn, onSuccess } = seen.options as {
      mutationFn: (choice: unknown) => Promise<unknown>;
      onSuccess: () => void;
    };
    const choice = { savedHotelIds: [], enquiryIds: ["e"], serviceAgreementIds: [] };
    await mutationFn(choice);
    expect(seen.request).toHaveBeenCalledWith(
      `/projects-admin/weddings/${PROJECT_ID}/records`,
      expect.objectContaining({ method: "POST", body: choice }),
    );
    onSuccess();
    const again = seen.invalidated.map((filter) => JSON.stringify(filter));
    for (const key of ["weddings", "wedding-setup", "enquiries", "approvals"]) {
      expect(again.some((filter) => filter.includes(key))).toBe(true);
    }
  });
});
