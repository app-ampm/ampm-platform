import { setAccessToken } from "@/lib/session";

import type * as RouterStub from "./portal.test-router";

import { failure, renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { OWN_WEDDING, SANGEET } from "../own-weddings/own-weddings.fixtures";
import {
  CLOSED,
  LINES,
  NEEDS_REPLY,
  REQUEST,
  requestsApi,
  type AskedFixture,
} from "../requests/requests.fixtures";
import { jsonResponse, ME_SUBSCRIBER } from "./portal.fixtures";
import { NewRequestPage, RequestPage, RequestsPage } from "./requests-pages";

/* What a family asks of AMPM: the list and the form (CP-36), and one request (CP-37), D-320. */

const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock("expo-router", () =>
  jest.requireActual<typeof RouterStub>("./portal.test-router").expoRouterStub({
    push: (href) => mockPush(href),
    replace: (href) => mockReplace(href),
    back: jest.fn(),
  }),
);
const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

/** What was sent, by its address: the bodies in order. */
let sent: { readonly path: string; readonly body: unknown }[];
const showAs = (page: React.ReactElement, fixture: AskedFixture) => {
  const api = requestsApi(fixture);
  return renderWithApi(page, async (input, init) => {
    if (init?.method === "POST")
      sent.push({
        path: new URL(String(input)).pathname.replace(/^\/v1/, ""),
        body: init.body ? JSON.parse(String(init.body)) : undefined,
      });
    return api(input, init);
  });
};

beforeEach(() => {
  sent = [];
  setAccessToken("signed-in-token");
  setToday("2026-12-22T06:30:00.000Z");
  mockWindow.width = 390;
  mockPush.mockClear();
  mockReplace.mockClear();
});

describe("what the family has asked", () => {
  it("shows where each one stands on a phone, and what is settled under them", async () => {
    await showAs(<RequestsPage />, { requests: [NEEDS_REPLY, REQUEST, CLOSED] });
    expect(await screen.findByRole("header", { name: "Requests" })).toBeOnTheScreen();
    expect(screen.getByRole("tab", { name: "Requests" })).toBeSelected();
    const asked = await screen.findByTestId(`request-${NEEDS_REPLY.id}`);
    expect(within(asked).getByText("Answer this")).toBeOnTheScreen();
    expect(within(asked).getByText("Kabir, 18 December")).toBeOnTheScreen();
    expect(within(asked).getByText("The hotel. Ritu asked you something")).toBeOnTheScreen();
    expect(
      within(screen.getByTestId(`request-${REQUEST.id}`)).getByText("Asked today"),
    ).toBeOnTheScreen();
    expect(await screen.findByRole("header", { name: "Settled" })).toBeOnTheScreen();
    const settled = within(screen.getByTestId(`request-${CLOSED.id}`));
    expect(settled.getByText("Answered")).toBeOnTheScreen();
    expect(settled.getByText("5 December")).toBeOnTheScreen();
    await fireEvent.press(asked);
    expect(mockPush).toHaveBeenCalledWith(`/portal/wedding/requests/${NEEDS_REPLY.id}`);
    await fireEvent.press(screen.getByTestId("requests-new"));
    expect(mockPush).toHaveBeenLastCalledWith("/portal/wedding/requests/new");
  });

  it("says what to ask for when nothing was, with the way to it", async () => {
    await showAs(<RequestsPage />, {});
    expect(await screen.findByText("Nothing asked yet")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Ask for something"));
    expect(mockPush).toHaveBeenCalledWith("/portal/wedding/requests/new");
  });

  it("says so when it couldn't be read, and reads it again", async () => {
    let answers = 0;
    const api = requestsApi({ requests: [REQUEST] });
    await renderWithApi(<RequestsPage />, async (input, init) => {
      const isList = String(input).includes("/client-requests?state=open");
      return isList && answers++ === 0 ? failure("internal", 500) : api(input, init);
    });
    await fireEvent.press(await screen.findByText("Try again"));
    expect(await screen.findByTestId(`request-${REQUEST.id}`)).toBeOnTheScreen();
  });

  it("has the list and the form side by side at a desk, and opens what was sent", async () => {
    mockWindow.width = 1440;
    await showAs(<RequestsPage />, {
      requests: [NEEDS_REPLY],
      extra: { "POST /client-requests": () => jsonResponse({ data: REQUEST }) },
    });
    expect(await screen.findByRole("header", { name: "Open" })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Ask for something" })).toBeOnTheScreen();
    expect(screen.queryByTestId("requests-new")).toBeNull();
    expect(screen.getByText("Kabir, 18 December")).toBeOnTheScreen();
    await fireEvent.press(await screen.findByText("Guests"));
    await fireEvent.changeText(
      screen.getByTestId("request-words"),
      "Can two cousins share a room?",
    );
    await fireEvent.press(await screen.findByText("Send to Ritu"));
    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith(`/portal/wedding/requests/${REQUEST.id}`),
    );
    expect(sent).toEqual([
      {
        path: "/client-requests",
        body: {
          projectId: OWN_WEDDING.id,
          requestType: "question",
          topic: "guests",
          functionId: null,
          description: "Can two cousins share a room?",
        },
      },
    ]);
    // Behind the page that opened, the form is empty for the next one.
    expect(screen.getByTestId("request-words")).toHaveProp("value", "");
  });
});

describe("asking for something", () => {
  const fromSangeet = {
    weddingId: OWN_WEDDING.id,
    functionId: SANGEET.id,
    kind: "change_request" as const,
  };

  it("starts from the function it was opened from, and takes the form's place once sent", async () => {
    await showAs(<NewRequestPage about={fromSangeet} />, {
      extra: { "POST /client-requests": () => jsonResponse({ data: REQUEST }) },
    });
    expect(await screen.findByRole("tab", { name: "A change" })).toBeSelected();
    expect(await screen.findByRole("button", { name: "Sangeet" })).toBeSelected();
    expect(await screen.findByText(/^Ritu checks what it changes/)).toBeOnTheScreen();
    expect(screen.getByTestId("request-send")).toBeDisabled();
    await fireEvent.changeText(screen.getByTestId("request-words"), "Two more songs, please.");
    await fireEvent.press(screen.getByTestId("request-send"));
    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith(`/portal/wedding/requests/${REQUEST.id}`),
    );
    expect(sent[0]?.body).toMatchObject({
      requestType: "change_request",
      functionId: SANGEET.id,
      topic: null,
    });
  });

  it("keeps the words when they didn't reach AMPM, and says so", async () => {
    await showAs(<NewRequestPage about={{}} />, {
      extra: { "POST /client-requests": () => failure("internal", 500) },
    });
    await fireEvent.changeText(await screen.findByTestId("request-words"), "Is there parking?");
    await fireEvent.press(screen.getByTestId("request-send"));
    expect(await screen.findByRole("alert")).toBeOnTheScreen();
    expect(screen.getByTestId("request-words")).toHaveProp("value", "Is there parking?");
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("starts from the guests, on the way from the page of who is coming", async () => {
    const fromGuests = { weddingId: OWN_WEDDING.id, topic: "guests", kind: "question" } as const;
    await showAs(<NewRequestPage about={fromGuests} />, {});
    expect(await screen.findByRole("button", { name: "Guests" })).toBeSelected();
    expect(screen.getByRole("tab", { name: "A question" })).toBeSelected();
  });

  it("lets go of what it is about when it is pressed again", async () => {
    await showAs(<NewRequestPage about={fromSangeet} />, {});
    await fireEvent.press(await screen.findByRole("button", { name: "Sangeet" }));
    expect(screen.getByRole("button", { name: "Sangeet" })).not.toBeSelected();
  });

  it("asks which wedding, of a family on two, and only for help once it is over", async () => {
    const over = {
      ...OWN_WEDDING,
      id: "018f0000-0000-7000-8000-0000000e0002",
      name: "Meera & Dev",
    };
    const weddings = [OWN_WEDDING, { ...over, status: "closed" as const }];
    const path = `/projects/weddings/${over.id}`;
    await showAs(<NewRequestPage about={{}} />, {
      extra: {
        "GET /projects/weddings": () => jsonResponse({ data: { items: weddings } }),
        [`GET ${path}`]: () => failure("not_found", 404),
        [`GET ${path}/functions`]: () => failure("not_found", 404),
      },
    });
    await fireEvent.changeText(await screen.findByTestId("request-words"), "A copy of the invoice");
    expect(screen.getByTestId("request-send")).toBeDisabled();
    await fireEvent.press(screen.getByTestId("request-wedding"));
    await fireEvent.press(await screen.findByRole("radio", { name: "Meera & Dev" }));
    expect(await screen.findByText(/^What do you need help with/)).toBeOnTheScreen();
    expect(screen.queryByTestId("request-kind")).toBeNull();
    expect(screen.getByText(/Your wedding is over/)).toBeOnTheScreen();
    expect(screen.getByTestId("request-send")).toBeEnabled();
  });
});

describe("one request", () => {
  it("says where it stands and what was said, and writes back", async () => {
    await showAs(<RequestPage requestId={NEEDS_REPLY.id} />, {
      requests: [NEEDS_REPLY],
      lines: LINES,
      extra: {
        [`POST /client-requests/${NEEDS_REPLY.id}/messages`]: () =>
          jsonResponse({ data: { ...LINES[1], id: "018f0000-0000-7000-8000-0000000f00a3" } }),
      },
    });
    expect(await screen.findByRole("header", { name: "Parking for sixty cars" })).toBeOnTheScreen();
    expect(screen.getByText("Request 29, about the hotel")).toBeOnTheScreen();
    expect(screen.getByText("Answer this")).toBeOnTheScreen();
    expect(screen.getByLabelText("1. Asked. 18 December, by Kabir")).toBeOnTheScreen();
    expect(screen.getByLabelText(/^2\. Needs your reply\. Ritu needs to know/)).toBeOnTheScreen();
    expect(screen.getByText("Is there parking for sixty cars at the hotel?")).toBeOnTheScreen();
    expect(await screen.findByText("None, they all drive.")).toBeOnTheScreen();
    expect(screen.getByText("Ritu, yesterday")).toBeOnTheScreen();
    // Kabir's own to take back.
    expect(screen.queryByTestId("request-withdraw")).toBeNull();
    await fireEvent.changeText(screen.getByPlaceholderText("Write to Ritu"), "Two by coach.");
    await fireEvent.press(screen.getByRole("button", { name: /Send/ }));
    await waitFor(() =>
      expect(sent).toEqual([
        {
          path: `/client-requests/${NEEDS_REPLY.id}/messages`,
          body: { body: "Two by coach." },
        },
      ]),
    );
    await waitFor(() =>
      expect(screen.getByPlaceholderText("Write to Ritu")).toHaveProp("value", ""),
    );
  });

  it("is taken back by whoever asked, once they say they mean it", async () => {
    const taken = { ...REQUEST, status: "withdrawn", canReply: false, canWithdraw: false } as const;
    await showAs(<RequestPage requestId={REQUEST.id} />, {
      requests: [REQUEST],
      extra: {
        [`POST /client-requests/${REQUEST.id}/withdraw`]: () => jsonResponse({ data: taken }),
      },
    });
    await fireEvent.press(await screen.findByTestId("request-withdraw"));
    expect(sent).toEqual([]);
    await fireEvent.press(await screen.findByTestId("request-withdraw-sheet-confirm"));
    await waitFor(() => expect(sent[0]?.path).toBe(`/client-requests/${REQUEST.id}/withdraw`));
  });

  it("is finished once AMPM closed it, with the way to ask for something else", async () => {
    await showAs(<RequestPage requestId={CLOSED.id} />, { requests: [CLOSED] });
    expect(await screen.findByText("This request is finished.")).toBeOnTheScreen();
    expect(screen.queryByTestId("request-reply")).toBeNull();
    expect(screen.queryByTestId("request-withdraw")).toBeNull();
    await fireEvent.press(screen.getByTestId("request-ask-again"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/portal/wedding/requests/new",
      params: { wedding: OWN_WEDDING.id },
    });
  });

  it("keeps where it stands beside the talk at a desk", async () => {
    mockWindow.width = 1440;
    await showAs(<RequestPage requestId={REQUEST.id} />, { requests: [REQUEST] });
    const panel = await screen.findByTestId("request-standing");
    expect(within(panel).getByRole("header", { name: "Where it stands" })).toBeOnTheScreen();
    expect(within(panel).getByLabelText("1. Asked. Today, by you")).toBeOnTheScreen();
    expect(within(panel).getByLabelText(/^2\. With your AMPM team/)).toBeOnTheScreen();
    expect(screen.getByText("Request 31, about Sangeet")).toBeOnTheScreen();
    expect(screen.queryByText("Answer this")).toBeNull();
    expect(await screen.findByPlaceholderText("Write to Ritu")).toBeOnTheScreen();
  });

  it("isn't there for somebody it isn't theirs to read", async () => {
    await showAs(<RequestPage requestId="018f0000-0000-7000-8000-0000000fffff" />, {
      extra: {
        "GET /client-requests/018f0000-0000-7000-8000-0000000fffff": () =>
          failure("not_found", 404),
      },
    });
    expect(await screen.findByText("This request isn’t here")).toBeOnTheScreen();
  });
});

it("shows a client with no wedding what the Wedding tab shows, and asks for no requests", async () => {
  const asked: string[] = [];
  const api = requestsApi({ me: ME_SUBSCRIBER });
  await renderWithApi(<RequestsPage />, async (input, init) => {
    asked.push(String(input));
    return api(input, init);
  });
  expect(await screen.findByRole("header", { name: /^This opens when AMPM/ })).toBeOnTheScreen();
  expect(asked.some((url) => url.includes("/client-requests"))).toBe(false);
});
