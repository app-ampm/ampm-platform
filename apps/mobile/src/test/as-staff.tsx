import type { ReactElement } from "react";
import type { QueryClient } from "@tanstack/react-query";

import { ME_QUERY_KEY } from "@ampm/api-client";
import type { StaffRoleCode } from "@ampm/core";

import { staffMeFixture } from "@/features/accounts/accounts.test-utils";

import { createTestQueryClient, ok, renderWithApi, type FetchFn } from "./api";

/**
 * A page as a role has it open: who is signed in is known before the page asks for anything, as in the app, so what
 * the role may do is on the page from the first look.
 *
 *   await renderAsStaff("FA", <HotelRatesScreen hotelId={HOTEL_ID} />, ratesFetch({}));
 */
export async function renderAsStaff(
  role: StaffRoleCode,
  ui: ReactElement,
  fetchImpl: FetchFn,
): Promise<QueryClient> {
  const me = staffMeFixture([role]);
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(ME_QUERY_KEY, me);
  const answer: FetchFn = (input, init) =>
    String(input).endsWith("/me") ? Promise.resolve(ok(me)) : fetchImpl(input, init);
  return renderWithApi(ui, answer, { queryClient });
}
