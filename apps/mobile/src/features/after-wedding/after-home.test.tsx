import { Linking } from "react-native";

import type { ClientWeddingView, FamilyAfterwards, MeResponse } from "@ampm/core";

import { setAccessToken } from "@/lib/session";

import { renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor } from "../../test/render";
import { PAID_PART, PAYMENTS, TO_PAY } from "../own-weddings/family-payment.fixtures";
import { onWedding, OWN_WEDDING, SANGEET } from "../own-weddings/own-weddings.fixtures";
import {
  failure,
  jsonResponse,
  ME_SUBSCRIBER,
  portalApi,
  type Handler,
} from "../portal/portal.fixtures";
import type * as RouterStub from "../portal/portal.test-router";
import { PortalScreen } from "../portal/portal-screen";

/* A family's home once its wedding is over (App-After, Portal-After, CP-40, CP-41, D-428). */

const mockPush = jest.fn();
jest.mock("expo-router", () =>
  jest.requireActual<typeof RouterStub>("../portal/portal.test-router").expoRouterStub({
    push: (href) => mockPush(href),
    replace: jest.fn(),
    back: jest.fn(),
  }),
);
const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const AT = `/projects/weddings/${OWN_WEDDING.id}`;
const OVER: ClientWeddingView = { ...OWN_WEDDING, status: "closure" };
const CLOSED: ClientWeddingView = {
  ...OVER,
  status: "closed",
  closedOn: "2027-02-20",
  readUntil: "2027-05-21",
};
const NEXT: ClientWeddingView = {
  ...OWN_WEDDING,
  id: "018f0000-0000-7000-8000-0000000d0009",
  name: "Meera & Dev",
};
const ASKED: FamilyAfterwards = { gallery: null, feedback: null, isAsked: true };
const GALLERY = {
  url: "https://photos.example.com/ananya-kabir",
  note: "612 are ready. The film comes by 28 March.",
};
const TOLD = {
  rating: 4,
  keepDoing: "Showing us every version first",
  mayQuote: true,
  sentAt: "2027-02-21T06:30:00.000Z",
};
const data = (value: unknown) => () => jsonResponse({ data: value });

interface Given {
  readonly after?: FamilyAfterwards;
  readonly weddings?: readonly ClientWeddingView[];
  readonly weddingId?: string;
  readonly features?: string[];
  readonly extra?: Readonly<Record<string, Handler>>;
  readonly me?: MeResponse;
}

const sent: unknown[] = [];

async function show({
  after = ASKED,
  weddings = [OVER],
  weddingId,
  features = ["weddings", "wedding_day"],
  extra = {},
  me = ME_SUBSCRIBER,
}: Given = {}): Promise<void> {
  const api = portalApi(onWedding(me, features), {
    "GET /projects/weddings": data({ items: weddings }),
    ...Object.fromEntries(
      weddings.map(({ id }) => [
        `GET /projects/weddings/${id}/functions`,
        data({ items: [SANGEET] }),
      ]),
    ),
    [`GET ${AT}/afterwards`]: data(after),
    [`GET ${AT}/payments`]: data({ ...PAYMENTS, milestones: [PAID_PART] }),
    [`GET ${AT}/closing-statement`]: data({ isReady: false }),
    [`POST ${AT}/feedback`]: (init) => {
      sent.push(JSON.parse(String(init?.body)));
      return jsonResponse({ data: { ...after, feedback: TOLD, isAsked: false } }, 201);
    },
    ...extra,
  });
  await renderWithApi(<PortalScreen weddingId={weddingId} />, api);
}
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));

beforeEach(() => {
  setAccessToken("signed-in-token");
  setToday("2027-02-21T06:30:00.000Z");
  mockWindow.width = 390;
  mockPush.mockClear();
  sent.length = 0;
});

describe("a family's home once its wedding is over", () => {
  it.each([
    [390, "You did it,\nAnanya & Kabir"],
    [1440, "You did it, Ananya & Kabir"],
  ])(
    "asks how it was, and says when it was and that the photos come, at %i",
    async (width, title) => {
      mockWindow.width = width;
      await show();
      expect(await screen.findByTestId("feedback-form")).toBeOnTheScreen();
      expect(screen.queryByTestId("wedding-home")).toBeNull();
      expect(screen.getByText(title)).toBeOnTheScreen();
      const line = "Raj Niwas Palace, 12 to 14 February 2027. Everything from it stays here.";
      expect(screen.getByText(line)).toBeOnTheScreen();
      expect(screen.getByTestId("after-photos")).toBeOnTheScreen();
      expect(screen.queryByTestId("photos-open")).toBeNull();
      expect(await screen.findByText("Your account so far")).toBeOnTheScreen();
      expect(screen.getByLabelText("Paid, All of it")).toBeOnTheScreen();
    },
  );

  it("names the site their photos are on before it opens it", async () => {
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    await show({ after: { ...ASKED, gallery: GALLERY } });
    expect(await screen.findByText("Opens photos.example.com")).toBeOnTheScreen();
    expect(screen.getByText(GALLERY.note)).toBeOnTheScreen();
    await press("photos-open");
    expect(open).toHaveBeenCalledWith(GALLERY.url);
    open.mockRestore();
  });

  it("says until when they can read a closed one, and has their statement", async () => {
    const extra = { [`GET ${AT}/closing-statement`]: data({ isReady: true }) };
    await show({ weddings: [CLOSED], after: { ...ASKED, gallery: GALLERY }, extra });
    expect(await screen.findByText("Your wedding is finished")).toBeOnTheScreen();
    expect(screen.getByText("AMPM closed it on 20 February 2027.")).toBeOnTheScreen();
    expect(screen.getByText("You can read everything until 21 May 2027")).toBeOnTheScreen();
    const account = await screen.findByLabelText(/^Final account, ₹.*, all paid\. Download$/);
    expect(account).toBeOnTheScreen();
    expect(screen.getByText("Need something? Ask AMPM")).toBeOnTheScreen();
    await press("read-until-files");
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/portal/wedding/files",
      params: { wedding: OWN_WEDDING.id },
    });
  });

  it("says what is still to pay, and leaves the account out while there is no invoice", async () => {
    const owed = { [`GET ${AT}/payments`]: data({ ...PAYMENTS, milestones: [TO_PAY] }) };
    await show({ extra: owed });
    const line = "To pay, ₹6,50,000 left, “Before the invitations go” is due 4 January 2027.";
    expect(await screen.findByLabelText(line)).toBeOnTheScreen();
    await screen.unmount();
    await show({ extra: { [`GET ${AT}/payments`]: data({ ...PAYMENTS, milestones: [] }) } });
    expect(await screen.findByTestId("feedback-form")).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByTestId("after-account")).toBeNull());
  });

  it("keeps the home of before while the wedding day is switched off", async () => {
    await show({ features: ["weddings"] });
    expect(await screen.findByTestId("wedding-home")).toBeOnTheScreen();
    expect(screen.queryByTestId("after-home")).toBeNull();
  });

  it("opens on the wedding a notice is about, for a family on two", async () => {
    await show({ weddings: [NEXT, OVER], weddingId: OVER.id });
    expect(await screen.findByTestId("after-home")).toBeOnTheScreen();
    await screen.unmount();
    await show({ weddings: [NEXT, OVER] });
    expect(await screen.findByTestId("wedding-home")).toBeOnTheScreen();
  });

  it("says so when it can’t be read, and reads it again", async () => {
    let answers = 0;
    const flaky: Handler = () => {
      answers += 1;
      return answers === 1 ? failure("internal", 500) : jsonResponse({ data: ASKED });
    };
    await show({ extra: { [`GET ${AT}/afterwards`]: flaky } });
    await fireEvent.press(await screen.findByRole("button", { name: /Try again/ }));
    expect(await screen.findByTestId("feedback-form")).toBeOnTheScreen();
  });
});

describe("how it was, told once", () => {
  it("asks for a rating before it sends anything", async () => {
    await show();
    await press("feedback-send");
    expect(await screen.findByText("Choose one to five")).toBeOnTheScreen();
    expect(sent).toEqual([]);
  });

  it("sends what they chose and wrote, and reads it back", async () => {
    await show();
    await press("feedback-rating-4");
    await fireEvent.changeText(screen.getByTestId("feedback-words"), `  ${TOLD.keepDoing} `);
    await press("feedback-quote");
    await press("feedback-send");
    const told = await screen.findByTestId("feedback-told");
    expect(told).toHaveTextContent(/“Showing us every version first”/);
    expect(told).toHaveTextContent(/AMPM may quote it, without your names\./);
    expect(sent).toEqual([{ rating: 4, keepDoing: TOLD.keepDoing, mayQuote: true }]);
    expect(screen.queryByTestId("feedback-form")).toBeNull();
  });

  it("lets nobody be quoted who did not say so", async () => {
    await show();
    await press("feedback-rating-5");
    await press("feedback-send");
    expect(await screen.findByTestId("feedback-told")).toBeOnTheScreen();
    expect(sent).toEqual([{ rating: 5, keepDoing: null, mayQuote: false }]);
  });

  it("keeps what they wrote when it doesn’t arrive", async () => {
    const refused: Handler = () => failure("unavailable", 503);
    await show({ extra: { [`POST ${AT}/feedback`]: refused } });
    await press("feedback-rating-2");
    await fireEvent.changeText(screen.getByTestId("feedback-words"), "The food");
    await press("feedback-send");
    await waitFor(() => expect(screen.getByTestId("feedback-send")).toBeEnabled());
    expect(screen.getByTestId("feedback-words").props["value"]).toBe("The food");
  });
});
