import { beforeEach, describe, expect, it, vi } from "vitest";

import { verificationsQueryKey } from "./use-hotel-rates";
import { STAFF_HOTELS_QUERY_KEY } from "./use-staff-hotels";
import {
  useRecordVerifications,
  VERIFICATION_QUEUE_QUERY_KEY,
  verificationQueuePath,
} from "./use-verification-queue";

const HOTEL_ID = "0192f1a0-0000-7000-8000-0000000c0002";

interface Seen {
  onSuccess: (() => void) | null;
  readonly invalidated: unknown[];
}

const seen = vi.hoisted((): Seen => ({ onSuccess: null, invalidated: [] }));

vi.mock("@tanstack/react-query", () => ({
  useMutation: (options: Pick<Seen, "onSuccess">) => {
    seen.onSuccess = options.onSuccess;
    return {};
  },
  useQueryClient: () => ({
    invalidateQueries: ({ queryKey }: { queryKey: unknown }) => {
      seen.invalidated.push(queryKey);
      return Promise.resolve();
    },
  }),
}));

vi.mock("../provider", () => ({ useApiClient: () => ({}) }));

describe("verification queue hooks (D-235)", () => {
  beforeEach(() => {
    seen.onSuccess = null;
    seen.invalidated.length = 0;
  });

  it("sends only the filters set, and the cursor", () => {
    expect(verificationQueuePath({})).toBe("/hotels-admin/verification-queue");
    expect(verificationQueuePath({ fieldGroup: "rates", all: "true" }, HOTEL_ID)).toBe(
      `/hotels-admin/verification-queue?fieldGroup=rates&all=true&cursor=${HOTEL_ID}`,
    );
  });

  it("refreshes the queue, the hotel's verifications and the catalogue after a bulk record", () => {
    useRecordVerifications(HOTEL_ID);
    seen.onSuccess?.();
    expect(seen.invalidated).toEqual([
      VERIFICATION_QUEUE_QUERY_KEY,
      verificationsQueryKey(HOTEL_ID),
      STAFF_HOTELS_QUERY_KEY,
    ]);
  });
});
