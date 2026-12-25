import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  STAFF_SERVICE_AGREEMENTS_QUERY_KEY,
  useCreateServiceAgreement,
  useTransitionServiceAgreement,
} from "./use-staff-service-agreements";
import { STAFF_DASHBOARD_QUERY_KEY } from "./use-staff-dashboard";
import { STAFF_ENQUIRIES_QUERY_KEY, staffEnquiryQueryKey } from "./use-staff-enquiries";

const ENQUIRY = "0192f1a0-0000-7000-8000-0000000f0001";

const seen = vi.hoisted(() => ({
  onSuccess: null as null | (() => void),
  onSettled: null as null | (() => void),
  invalidated: [] as unknown[],
}));

vi.mock("@tanstack/react-query", () => ({
  useMutation: (options: { onSuccess?: () => void; onSettled?: () => void }) => {
    seen.onSuccess = options.onSuccess ?? null;
    seen.onSettled = options.onSettled ?? null;
    return {};
  },
  useQuery: () => ({}),
  useQueryClient: () => ({
    invalidateQueries: ({ queryKey }: { queryKey: unknown }) => {
      seen.invalidated.push(queryKey);
      return Promise.resolve();
    },
  }),
}));

vi.mock("../provider", () => ({ useApiClient: () => ({}) }));

describe("staff agreement hooks without an enquiry (D-240)", () => {
  beforeEach(() => {
    seen.invalidated.length = 0;
  });

  it("refreshes only the agreements for one drafted from the account", () => {
    useCreateServiceAgreement();
    seen.onSuccess?.();
    expect(seen.invalidated).toEqual([STAFF_SERVICE_AGREEMENTS_QUERY_KEY]);
  });

  it("also refreshes the enquiry and its list for one tied to an enquiry", () => {
    useTransitionServiceAgreement("a1", ENQUIRY);
    seen.onSettled?.();
    expect(seen.invalidated).toEqual([
      STAFF_SERVICE_AGREEMENTS_QUERY_KEY,
      staffEnquiryQueryKey(ENQUIRY),
      STAFF_ENQUIRIES_QUERY_KEY,
      STAFF_DASHBOARD_QUERY_KEY,
    ]);
  });
});
