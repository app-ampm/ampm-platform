import { setAccessToken } from "@/lib/session";

import { renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen } from "../../test/render";
import { familyFilesHref } from "../own-weddings/own-wedding.format";
import { OWN_WEDDING } from "../own-weddings/own-weddings.fixtures";
import { jsonResponse } from "../portal/portal.fixtures";
import type * as RouterStub from "../portal/portal.test-router";
import { RequestPage, RequestsPage } from "../portal/requests-pages";
import { REQUEST, requestsApi, type AskedFixture } from "./requests.fixtures";

/* What the family asked of AMPM as a part of their wedding, beside its functions and its files (ARequests). */

const mockReplace = jest.fn();
const mockBack = jest.fn();
jest.mock("expo-router", () =>
  jest.requireActual<typeof RouterStub>("../portal/portal.test-router").expoRouterStub({
    push: jest.fn(),
    replace: (href) => mockReplace(href),
    back: () => mockBack(),
  }),
);

const showAs = (page: React.ReactElement, fixture: AskedFixture) =>
  renderWithApi(page, requestsApi(fixture));

beforeEach(() => {
  setAccessToken("signed-in-token");
  setToday("2026-12-22T06:30:00.000Z");
  mockReplace.mockClear();
  mockBack.mockClear();
});

describe("one of the parts of their wedding", () => {
  const over = {
    ...OWN_WEDDING,
    id: "018f0000-0000-7000-8000-0000000e0002",
    name: "Meera & Dev",
    status: "closed" as const,
  };
  const both = {
    "GET /projects/weddings": () => jsonResponse({ data: { items: [over, OWN_WEDDING] } }),
  };

  it("goes on to the other parts of the wedding the address names", async () => {
    await showAs(<RequestsPage weddingId={over.id} />, { requests: [REQUEST], extra: both });
    await fireEvent.press(await screen.findByRole("tab", { name: "Files" }));
    expect(mockReplace).toHaveBeenCalledWith(familyFilesHref(over.id));
    // It still lists what they asked about every one of them, each by its wedding.
    expect(await screen.findByText(`${OWN_WEDDING.name}. Sangeet`)).toBeOnTheScreen();
  });

  it("is of the one still to come when the address names none", async () => {
    await showAs(<RequestsPage />, { extra: both });
    await fireEvent.press(await screen.findByRole("tab", { name: "Files" }));
    expect(mockReplace).toHaveBeenCalledWith(familyFilesHref(OWN_WEDDING.id));
  });

  it("has all of them behind its tab, from the page of one", async () => {
    await showAs(<RequestPage requestId={REQUEST.id} />, { requests: [REQUEST] });
    await fireEvent.press(await screen.findByRole("tab", { name: "Requests" }));
    expect(mockBack).toHaveBeenCalled();
  });
});
