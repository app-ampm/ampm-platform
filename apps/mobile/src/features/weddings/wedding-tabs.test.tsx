import type { MeResponse } from "@ampm/core";

import { fireEvent, screen, waitFor } from "../../test/render";
import { ON_IT } from "../wedding-functions/wedding-functions.test-utils";
import { WeddingTabs } from "./wedding-tabs";
import {
  priyasMe,
  renderWithApi,
  WEDDING_ID,
  weddingFixture,
  weddingsApi,
  weddingsMe,
} from "./weddings.test-utils";

/* The parts of a wedding each role may open (Admin-Members). */

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: mockReplace,
    canGoBack: () => true,
  }),
}));

const tabs = <WeddingTabs wedding={weddingFixture()} section="overview" />;
const staff = (role: MeResponse["roles"][number]) => weddingsMe([role], ON_IT);
const labels = () =>
  screen.queryAllByRole("tab").map((tab) => String(tab.props.accessibilityLabel));

describe("WeddingTabs", () => {
  it.each<[string, () => MeResponse, boolean]>([
    ["the Project Manager", priyasMe, true],
    ["the Creative lead", () => staff("CD"), true],
    ["Hospitality", () => staff("HL"), true],
    ["Finance", () => staff("FA"), false],
  ])("shows %s Designs only where they may read them", async (_who, me, hasDesigns) => {
    await renderWithApi(tabs, weddingsApi(me()).fetch);
    expect(await screen.findByRole("tab", { name: "Functions" })).toBeOnTheScreen();
    await waitFor(() => expect(labels().length).toBeGreaterThan(1));
    expect(screen.queryByRole("tab", { name: "Designs" }) !== null).toBe(hasDesigns);
  });

  it("puts a tab in the place of the page, so that back returns to the weddings", async () => {
    await renderWithApi(tabs, weddingsApi(priyasMe()).fetch);
    await fireEvent.press(await screen.findByRole("tab", { name: "Designs" }));
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]/designs",
      params: { projectId: WEDDING_ID },
    });
  });
});
