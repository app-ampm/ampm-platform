import { QueryClient } from "@tanstack/react-query";
import { expect, it } from "vitest";

import { STAFF_DASHBOARD_QUERY_KEY } from "./use-staff-dashboard";
import { readEnquiriesAgain, staffEnquiryQueryKey } from "./use-staff-enquiries";

it("reads an enquiry, its queue and the number of those waiting again, and nothing else", () => {
  const queryClient = new QueryClient();
  const enquiry = staffEnquiryQueryKey("e1");
  for (const key of [enquiry, STAFF_DASHBOARD_QUERY_KEY, ["leads"]])
    queryClient.setQueryData(key, {});
  readEnquiriesAgain(queryClient);
  const isStale = (key: readonly unknown[]) => queryClient.getQueryState(key)?.isInvalidated;
  expect(isStale(enquiry)).toBe(true);
  expect(isStale(STAFF_DASHBOARD_QUERY_KEY)).toBe(true);
  expect(isStale(["leads"])).toBe(false);
});
