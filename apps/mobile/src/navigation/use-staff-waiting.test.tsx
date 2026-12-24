import { Text } from "react-native";

import { useMe } from "@ampm/api-client";
import type { StaffRoleCode } from "@ampm/core";

import { COUNTS, queueApi } from "@/features/wedding-requests/wedding-requests.test-utils";
import { weddingsMe } from "@/features/weddings/weddings.test-utils";

import { renderWithApi } from "../test/api";
import { screen, waitFor } from "../test/render";
import { useStaffWaiting } from "./use-staff-waiting";

function Weddings() {
  const { data: me } = useMe();
  const { weddings } = useStaffWaiting(me);
  return me ? <Text testID="weddings">{String(weddings)}</Text> : null;
}

const COUNTS_PATH = "/client-requests-admin/counts";

async function open(roles: StaffRoleCode[], features = ["weddings"]) {
  const api = queueApi([], { me: weddingsMe(roles, { features }) });
  await renderWithApi(<Weddings />, api.fetch);
  expect(await screen.findByTestId("weddings")).toBeOnTheScreen();
  return api.sent.map(({ path }) => path);
}

describe("the gold count on Weddings (D-321)", () => {
  // The Hotel team's grant is for requests about a hotel alone.
  it.each(["PM", "CD", "HT", "SA"] as const)("is what waits for a %s to act on", async (role) => {
    await open([role]);
    await waitFor(() =>
      expect(screen.getByTestId("weddings")).toHaveTextContent(String(COUNTS.forYou)),
    );
  });

  it("is not asked for while weddings are switched off", async () => {
    expect(await open(["PM"], [])).not.toContain(COUNTS_PATH);
    expect(screen.getByTestId("weddings")).toHaveTextContent("0");
  });
});
