import { Linking } from "react-native";

import type { GalleryLink, StaffRoleCode, WeddingFeedback } from "@ampm/core";

import { ok, type Route } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor } from "../../test/render";
import { dayMe } from "../wedding-readiness/readiness.test-utils";
import { renderWithApi, weddingFixture, written } from "../weddings/weddings.test-utils";
import { closingApi, WEDDING } from "./closing-list.test-utils";
import { ClosingPage } from "./closing-page";

/* The family's side of the closing page (TW-45, D-428): the link to their photos, and what they said of it. */

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));

const LINK: GalleryLink = { url: "https://photos.example.com/rhea", note: "612 are ready." };
const SAID: WeddingFeedback["items"][number] = {
  id: "0192f1a0-0000-7000-8000-0000000f0001",
  name: "Rhea Kapoor",
  rating: 4,
  keepDoing: "Showing us every version first",
  mayQuote: false,
  sentAt: "2027-02-19T06:30:00.000Z",
};

interface Given {
  readonly role?: StaffRoleCode;
  readonly status?: "live" | "closure" | "closed";
  readonly gallery?: GalleryLink | null;
  readonly items?: WeddingFeedback["items"];
}

async function show({ role = "PM", status = "closure", gallery = null, items = [] }: Given = {}) {
  const routes: Record<string, Route> = {
    [`${WEDDING}/gallery`]: (init) =>
      ok(init?.method === "PUT" ? JSON.parse(String(init.body)) : { gallery }),
    [`${WEDDING}/feedback`]: () => ok({ items }),
  };
  const api = closingApi(dayMe(role), undefined, routes);
  const wedding = weddingFixture({ status, dateFrom: "2027-02-12", dateTo: "2027-02-14" });
  await renderWithApi(<ClosingPage wedding={wedding} onMove={jest.fn()} />, api.fetch);
  return api;
}
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = (testID: string, text: string) =>
  fireEvent.changeText(screen.getByTestId(testID), text);
const PUT = { method: "PUT", path: `${WEDDING}/gallery` };

beforeEach(() => setToday("2027-02-20T11:00:00+05:30"));

describe("the link to the family's photos", () => {
  it("is put in once the photographer sent it, and refused while it is no safe address", async () => {
    const api = await show();
    await press("closing-photos-set");
    await type("photos-link-url", "photos.example.com/rhea");
    await press("photos-link-save");
    expect(await screen.findByText(/^Paste the whole address/)).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    await type("photos-link-url", ` ${LINK.url} `);
    await type("photos-link-note", "612 are ready.");
    await press("photos-link-save");
    await waitFor(() => expect(written(api)).toMatchObject([{ ...PUT, body: { gallery: LINK } }]));
    expect(await screen.findByText("photos.example.com")).toBeOnTheScreen();
  });

  it("opens to be checked, and is taken away again", async () => {
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    const api = await show({ gallery: LINK });
    await press("closing-photos-open");
    expect(open).toHaveBeenCalledWith(LINK.url);
    open.mockRestore();
    await press("closing-photos-set");
    await press("photos-link-away");
    await waitFor(() => expect(written(api)).toMatchObject([{ ...PUT, body: { gallery: null } }]));
    expect(await screen.findByText(/has no link to them here/)).toBeOnTheScreen();
  });

  it("can still go once the wedding is closed, after it is asked", async () => {
    const api = await show({ status: "closed", gallery: LINK });
    await press("closing-photos-drop");
    expect(await screen.findByText("Take the link off their home?")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    await press("closing-photos-drop-sheet-confirm");
    await waitFor(() => expect(written(api)).toMatchObject([{ ...PUT, body: { gallery: null } }]));
    expect(await screen.findByText(/has no link to them here/)).toBeOnTheScreen();
    expect(screen.queryByTestId("closing-photos-drop")).toBeNull();
  });

  it("is read only once the wedding is closed, and by nobody before it is over", async () => {
    await show({ status: "closed", gallery: LINK });
    expect(await screen.findByText("photos.example.com")).toBeOnTheScreen();
    expect(screen.queryByTestId("closing-photos-set")).toBeNull();
    await screen.unmount();
    await show({ role: "SM", status: "closed", gallery: LINK });
    expect(screen.queryByTestId("closing-photos-drop")).toBeNull();
    await screen.unmount();
    await show({ status: "live", gallery: LINK });
    expect(await screen.findByTestId("wedding-closing")).toBeOnTheScreen();
    expect(screen.queryByTestId("closing-photos")).toBeNull();
    expect(screen.queryByTestId("closing-feedback")).toBeNull();
  });
});

describe("what the family said", () => {
  it("reads each of them, and whether they may be quoted", async () => {
    const other = { ...SAID, id: SAID.id.replace("f0001", "f0002"), name: "Aarav Mehta" };
    await show({ items: [SAID, { ...other, keepDoing: null, mayQuote: true }] });
    const first = await screen.findByTestId(`feedback-${SAID.id}`);
    expect(first).toHaveTextContent(
      /“Showing us every version first”.*Rhea Kapoor, 19 February 2027/,
    );
    expect(first).toHaveTextContent(/4 of 5\. Not to be quoted\./);
    expect(screen.getByTestId(`feedback-${other.id}`)).toHaveTextContent(
      /4 of 5\. We may quote it, without names\./,
    );
  });

  it("says where the form is while nobody has told", async () => {
    await show();
    expect(await screen.findByText(/^Nothing yet\. The form is on their home/)).toBeOnTheScreen();
  });

  it("is all that sales reads of the closing page", async () => {
    await show({ role: "SM", items: [SAID] });
    expect(await screen.findByTestId("closing-feedback")).toBeOnTheScreen();
    expect(screen.queryByTestId("closing-photos")).toBeNull();
    expect(screen.queryByTestId("closing-list")).toBeNull();
    expect(screen.queryByTestId("final-account")).toBeNull();
  });
});
