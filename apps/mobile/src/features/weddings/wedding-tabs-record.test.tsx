import type { StaffRoleCode } from "@ampm/core";

import { screen, waitFor } from "../../test/render";
import { ON_IT } from "../wedding-functions/wedding-functions.test-utils";
import { WEDDING_PARTS } from "./wedding-parts.fixtures";
import { WeddingTabs } from "./wedding-tabs";
import { renderWithApi, weddingFixture, weddingsApi, weddingsMe } from "./weddings.test-utils";

/* The tabs of the old menu, against what each role could open before the new one (wedding-parts.fixtures.ts). */

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
}));

describe("the parts of a wedding", () => {
  it.each(Object.entries(WEDDING_PARTS) as [StaffRoleCode, string][])(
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
