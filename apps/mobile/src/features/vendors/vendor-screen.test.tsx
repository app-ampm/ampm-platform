import { pickFile } from "@ampm/ui";
import type * as UiModule from "@ampm/ui";

import { pendingFetch } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { ON_IT } from "../wedding-functions/wedding-functions.test-utils";
import { WEDDING_ID } from "../weddings/weddings.test-utils";
import { VendorScreen } from "./vendor-screen";
import {
  clientViewFixture,
  DAYS_ID,
  failure,
  FRAMES,
  FRAMES_ID,
  ok,
  OLD_DAYS_ID,
  PHOTOGRAPHY_ID,
  renderWithApi,
  TODAY,
  vendorsApi,
  weddingsMe,
  written,
  type WeddingsApi,
} from "./vendors.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));
jest.mock("@ampm/ui", () => ({
  ...jest.requireActual<typeof UiModule>("@ampm/ui"),
  pickFile: jest.fn(),
}));
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 1440, height: 900, scale: 2, fontScale: 1 }),
}));

const page = <VendorScreen vendorId={FRAMES_ID} />;
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
/** The parts of the vendor the page asked the server for. */
const asked = ({ sent }: WeddingsApi): ReadonlySet<string> =>
  new Set(sent.map(({ path }) => path.replace(`${FRAMES}/`, "")));

beforeEach(() => {
  setToday(TODAY);
  mockPush.mockClear();
});

describe("what each role is given", () => {
  const PRIVATE = [
    "contact",
    "notes",
    "bank-details",
    "availability",
    "portfolio",
    "weddings",
    "quotes",
  ];

  it.each([
    ["VC", ["contact", "notes", "availability", "portfolio", "weddings", "quotes"]],
    ["SA", ["contact", "notes", "bank-details", "availability", "portfolio", "weddings", "quotes"]],
    ["FA", ["bank-details", "weddings", "quotes"]],
    ["PM", ["availability", "portfolio", "weddings", "quotes"]],
    ["CD", ["weddings"]],
    ["SM", []],
  ] as const)("asks only for what %s may read", async (role, parts) => {
    const api = vendorsApi(weddingsMe([role]));
    await renderWithApi(page, api.fetch);
    expect(await screen.findByRole("header", { name: "Monsoon Frames" })).toBeOnTheScreen();
    await waitFor(() => {
      for (const part of parts) expect(asked(api)).toContain(part);
    });
    for (const part of PRIVATE.filter((one) => !(parts as readonly string[]).includes(one))) {
      expect(asked(api)).not.toContain(part);
    }
  });

  it("shows Sales the profile and their work, and no way to change anything", async () => {
    await renderWithApi(page, vendorsApi(weddingsMe(["SM"])).fetch);
    expect(await screen.findByText("Families see 1 picture of their work")).toBeOnTheScreen();
    expect(screen.getByText("Quiet, natural photographs.")).toBeOnTheScreen();
    for (const hidden of ["vendor-edit-link", "vendor-contact", "vendor-notes", "vendor-bank"]) {
      expect(screen.queryByTestId(hidden)).toBeNull();
    }
  });
});

describe("their work", () => {
  it("counts what families see, and what AMPM has still to ask about", async () => {
    await renderWithApi(page, vendorsApi(weddingsMe(["VC"])).fetch);
    expect(
      await screen.findByText("Families see 1 picture of their work. 1 more still needs a yes"),
    ).toBeOnTheScreen();
    await press("vendor-photos-link");
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/vendors/[vendorId]/photos",
      params: { vendorId: FRAMES_ID },
    });
  });

  it("asks for the first ones when there are none", async () => {
    const api = vendorsApi(weddingsMe(["VC"]), {
      [`${FRAMES}/client-view`]: () => ok(clientViewFixture({ gallery: [] })),
      [`${FRAMES}/portfolio`]: () => ok({ items: [], nextCursor: null }),
    });
    await renderWithApi(page, api.fetch);
    expect(await screen.findByText("Families see no pictures of their work yet")).toBeOnTheScreen();
    expect(await screen.findByText("Add photos")).toBeOnTheScreen();
  });
});

describe("who to ring", () => {
  it("is changed in a sheet, with a wrong number refused before it is sent", async () => {
    const api = vendorsApi(weddingsMe(["VC"]));
    await renderWithApi(page, api.fetch);
    expect(await screen.findByLabelText("Call Studio desk")).toBeOnTheScreen();
    await press("vendor-contact-edit");
    await type("vendor-contact-phone", "12");
    await press("vendor-contact-save");
    expect(await screen.findByText(/^Enter a full phone number/)).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    await type("vendor-contact-phone", "+91 12345 67042");
    await press("vendor-contact-save");
    expect(await screen.findByText("The contact is saved")).toBeOnTheScreen();
    expect(written(api)).toEqual([
      expect.objectContaining({
        method: "PUT",
        path: `${FRAMES}/contact`,
        body: { contactName: "Studio desk", phone: "+911234567042", email: null },
      }),
    ]);
  });

  it("is offered to be added when nobody has written it down", async () => {
    const api = vendorsApi(weddingsMe(["VC"]), {
      [`${FRAMES}/contact`]: () => ok({ contactName: null, phone: null, email: null }),
    });
    await renderWithApi(page, api.fetch);
    expect(await screen.findByText("Nobody to ring is written down yet.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Add a contact")).toBeOnTheScreen();
  });

  it("says it alone could not be read, with the rest of the page there", async () => {
    const api = vendorsApi(weddingsMe(["VC"]), {
      [`${FRAMES}/contact`]: () => failure("internal", 500),
    });
    await renderWithApi(page, api.fetch);
    expect(await screen.findByText("Try again")).toBeOnTheScreen();
    expect(screen.getByText("About them")).toBeOnTheScreen();
    expect(await screen.findByTestId("vendor-notes")).toBeOnTheScreen();
  });
});

describe("what AMPM thinks of them", () => {
  it("is on the team's own panel, and is rated in a sheet", async () => {
    const api = vendorsApi(weddingsMe(["VC"]));
    await renderWithApi(page, api.fetch);
    const panel = await screen.findByTestId("vendor-notes");
    expect(within(panel).getByText("Only the team sees this")).toBeOnTheScreen();
    expect(within(panel).getByText("Book them early.")).toBeOnTheScreen();
    await press("vendor-notes-edit");
    await press("vendor-rating");
    await press("vendor-rating-option-none");
    await type("vendor-notes-text", "  ");
    await press("vendor-notes-save");
    expect(await screen.findByText("Saved")).toBeOnTheScreen();
    expect(written(api)[0]?.body).toEqual({ internalRating: null, internalNotes: null });
  });
});

describe("when they are free", () => {
  it("says which answers are too old, and hears one again", async () => {
    const api = vendorsApi(weddingsMe(["VC"]));
    await renderWithApi(page, api.fetch);
    const fresh = await screen.findByTestId(`vendor-days-${DAYS_ID}`);
    expect(within(fresh).getByText("Free")).toBeOnTheScreen();
    expect(within(fresh).getByText("Heard 2 Nov 2026, by Asha Verma")).toBeOnTheScreen();
    expect(screen.queryByTestId(`vendor-days-confirm-${DAYS_ID}`)).toBeNull();
    const old = screen.getByTestId(`vendor-days-${OLD_DAYS_ID}`);
    expect(within(old).getByText("Ask them again")).toBeOnTheScreen();
    await press(`vendor-days-confirm-${OLD_DAYS_ID}`);
    expect(await screen.findByText("Heard again today")).toBeOnTheScreen();
    expect(written(api)[0]?.path).toBe(`${FRAMES}/availability/${OLD_DAYS_ID}/confirm`);
  });

  it("says what new days still need, under each field", async () => {
    const api = vendorsApi(weddingsMe(["VC"]));
    await renderWithApi(page, api.fetch);
    await press("vendor-days-add");
    await press("vendor-days-save");
    expect(await screen.findByText("Choose the first day")).toBeOnTheScreen();
    expect(screen.getByText("Choose what they said")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
  });

  it("sends only what changed of days written down before", async () => {
    const api = vendorsApi(weddingsMe(["VC"]));
    await renderWithApi(page, api.fetch);
    await press(`vendor-days-edit-${DAYS_ID}`);
    await press("vendor-days-status");
    await press("vendor-days-status-option-booked");
    await press("vendor-days-save");
    expect(await screen.findByText("The days are saved")).toBeOnTheScreen();
    expect(written(api)).toEqual([
      expect.objectContaining({
        method: "PATCH",
        path: `${FRAMES}/availability/${DAYS_ID}`,
        body: { status: "booked" },
      }),
    ]);
  });

  it("is only read by a Project Manager", async () => {
    await renderWithApi(page, vendorsApi(weddingsMe(["PM"])).fetch);
    expect(await screen.findByTestId(`vendor-days-${DAYS_ID}`)).toBeOnTheScreen();
    expect(screen.queryByTestId("vendor-days-add")).toBeNull();
    expect(screen.queryByTestId(`vendor-days-edit-${DAYS_ID}`)).toBeNull();
  });
});

describe("the weddings they were offered for (D-330)", () => {
  const PHOTOGRAPHY = { id: PHOTOGRAPHY_ID, name: "Photography" };
  const theirs = {
    id: "018f0000-0000-7000-8000-000000110001",
    wedding: { id: WEDDING_ID, name: "Ananya & Kabir" },
    category: PHOTOGRAPHY,
    function: null,
    from: "2027-02-12",
    to: "2027-02-14",
    status: "selected",
    isPresented: true,
  };
  const elsewhere = {
    ...theirs,
    id: "018f0000-0000-7000-8000-000000110002",
    wedding: { id: "018f0000-0000-7000-8000-0000000e0009", name: "Tara & Dev" },
    function: { id: DAYS_ID, name: "Sangeet", functionDate: "2027-03-05" },
    from: "2027-03-05",
    to: "2027-03-05",
    status: "option",
    isPresented: false,
  };
  const routes = {
    [`${FRAMES}/weddings`]: () => ok({ items: [elsewhere, theirs], nextCursor: null }),
  };

  it("say what for, when and where it stands, and open only where the person works", async () => {
    await renderWithApi(page, vendorsApi(weddingsMe(["VC"], ON_IT), routes).fetch);
    const panel = within(await screen.findByTestId("vendor-weddings"));
    expect(await panel.findByText("Photography, Sangeet. 5 Mar 2027")).toBeOnTheScreen();
    expect(panel.getByText("Not sent yet")).toBeOnTheScreen();
    expect(panel.getByText("Photography. 12–14 Feb 2027")).toBeOnTheScreen();
    expect(panel.getByText("Chosen")).toBeOnTheScreen();
    expect(panel.queryByRole("link", { name: /^Tara & Dev/ })).toBeNull();
    await fireEvent.press(panel.getByRole("link", { name: /^Ananya & Kabir/ }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]/vendors/[optionId]",
      params: { projectId: WEDDING_ID, optionId: theirs.id },
    });
  });

  it("say so when there are none", async () => {
    await renderWithApi(page, vendorsApi(weddingsMe(["VC"])).fetch);
    expect(await screen.findByText("Not offered for a wedding yet.")).toBeOnTheScreen();
  });

  it("leave the rest of the page there when they could not be read", async () => {
    const failing = { [`${FRAMES}/weddings`]: () => failure("internal", 500) };
    await renderWithApi(page, vendorsApi(weddingsMe(["VC"]), failing).fetch);
    expect(await screen.findByRole("button", { name: /Try again/ })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Monsoon Frames" })).toBeOnTheScreen();
  });
});

describe("where they are paid", () => {
  const paper = {
    file: new Blob(["%PDF-1.4"], { type: "application/pdf" }),
    mimeType: "application/pdf",
    sizeBytes: 2_048,
    name: "bank.pdf",
  };

  it("is attached by Finance", async () => {
    jest.mocked(pickFile).mockResolvedValueOnce(paper);
    const api = vendorsApi(weddingsMe(["FA"]));
    await renderWithApi(page, api.fetch);
    await press("vendor-bank-attach");
    expect(await screen.findByText("The bank details are attached")).toBeOnTheScreen();
    expect(written(api)[0]?.path).toBe(`${FRAMES}/bank-details/file`);
  });

  it("is read by the Super Admin, who cannot attach another", async () => {
    await renderWithApi(page, vendorsApi(weddingsMe(["SA"])).fetch);
    expect(await screen.findByTestId("vendor-bank")).toBeOnTheScreen();
    expect(screen.queryByTestId("vendor-bank-attach")).toBeNull();
  });
});

describe("its other states", () => {
  it("loads", async () => {
    await renderWithApi(page, pendingFetch);
    expect(screen.getByTestId("vendor-loading")).toBeOnTheScreen();
  });

  it("reads the same for one that never was and one taken off", async () => {
    const api = vendorsApi(weddingsMe(["VC"]), { [FRAMES]: () => failure("not_found", 404) });
    await renderWithApi(page, api.fetch);
    expect(await screen.findByText("Vendor not found")).toBeOnTheScreen();
  });

  it("is closed while the weddings are off", async () => {
    await renderWithApi(page, vendorsApi(weddingsMe(["SA"], { features: [] })).fetch);
    expect(await screen.findByTestId("vendors-off")).toBeOnTheScreen();
    expect(screen.queryByText("Monsoon Frames")).toBeNull();
  });
});
