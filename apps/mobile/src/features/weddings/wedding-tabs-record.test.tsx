import type { StaffRoleCode } from "@ampm/core";

import { screen, waitFor } from "../../test/render";
import { ON_IT } from "../wedding-functions/wedding-functions.test-utils";
import { WeddingTabs } from "./wedding-tabs";
import { renderWithApi, weddingFixture, weddingsApi, weddingsMe } from "./weddings.test-utils";

/*
 * The parts of a wedding every role could open on 25 December 2026, before the team's new menu
 * (docs/planning/team-dashboard-plan.md, step 1). However they are drawn, nobody may lose or gain one.
 */

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
}));

const PARTS: Readonly<Record<StaffRoleCode, string>> = {
  SA: "Overview, Functions, Designs, Vendors, Budget, Invitations, Contracts, Payments, Requests, Approvals, Files, People, Hotels",
  SM: "Overview, Functions, Contracts, Payments, Requests, Files, People",
  HT: "Overview, Functions, Budget, Contracts, Payments, Requests, Files, Hotels",
  PM: "Overview, Functions, Designs, Vendors, Budget, Invitations, Contracts, Payments, Requests, Approvals, Files, People, Hotels",
  CD: "Overview, Functions, Designs, Vendors, Budget, Invitations, Requests, Files, People, Hotels",
  VC: "Overview, Functions, Designs, Vendors, Budget, Contracts, Payments, Requests, Files, People, Hotels",
  RG: "Overview, Functions, Designs, Invitations, Requests, Files, People, Hotels",
  HL: "Overview, Functions, Designs, Vendors, Budget, Requests, Files, People, Hotels",
  FA: "Overview, Functions, Vendors, Budget, Contracts, Payments, Requests, Files",
};

describe("the parts of a wedding", () => {
  it.each(Object.entries(PARTS) as [StaffRoleCode, string][])(
    "are the same for %s",
    async (role, parts) => {
      const me = weddingsMe([role], ON_IT);
      await renderWithApi(
        <WeddingTabs wedding={weddingFixture()} section="overview" />,
        weddingsApi(me).fetch,
      );
      await waitFor(() =>
        expect(
          screen
            .queryAllByRole("tab")
            .map((tab) => String(tab.props.accessibilityLabel))
            .join(", "),
        ).toBe(parts),
      );
    },
  );
});
