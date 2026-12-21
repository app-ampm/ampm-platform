import { useEffect, useState } from "react";

import type { HotelProposalInternalView } from "@ampm/core";
import { uiCopy } from "@ampm/ui";

import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  PROPOSAL_ID,
  proposalFixture,
  proposalWithoutGrant,
  type SentRequest,
} from "./commercial.fixtures";
import {
  ENQUIRY_ID,
  failure,
  jsonResponse,
  ok,
  page,
  renderWithApi,
  routedFetch,
  workspaceRoutes,
  type Route,
} from "./consultancy-admin.test-utils";
import { ProposalEditorScreen } from "./proposal-editor-screen";

const mockRouter = {
  back: jest.fn(),
  push: jest.fn(),
  replace: jest.fn(),
  setParams: jest.fn(),
  canGoBack: jest.fn(() => true),
};
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

const PROPOSALS = "GET /consultancy-admin/proposals";
const CREATE = "POST /consultancy-admin/proposals";
const UPDATE = `PATCH /consultancy-admin/proposals/${PROPOSAL_ID}`;
const SHARE = `POST /consultancy-admin/proposals/${PROPOSAL_ID}/share`;

/** The page's route, whose `version` the editor sets once a new proposal is saved. */
function EditorRoute({ version }: { readonly version: string | undefined }) {
  const [id, setId] = useState(version);
  useEffect(() => {
    mockRouter.setParams.mockImplementation((params: { readonly version: string }) =>
      setId(params.version),
    );
  }, []);
  return <ProposalEditorScreen enquiryId={ENQUIRY_ID} proposalId={id} />;
}

async function renderEditor(
  versions: () => readonly unknown[],
  { version, routes = {} }: { version?: string; routes?: Record<string, Route> } = {},
): Promise<SentRequest[]> {
  const sent: SentRequest[] = [];
  const answers = { ...workspaceRoutes(), [PROPOSALS]: () => page(versions()), ...routes };
  await renderWithApi(<EditorRoute version={version} />, routedFetch(answers, sent));
  return sent;
}

const button = (name: string | RegExp) => screen.findByRole("button", { name });
const press = async (name: string | RegExp): Promise<void> => {
  await fireEvent.press(await button(name));
};
const type = (testID: string, text: string) =>
  fireEvent.changeText(screen.getByTestId(testID), text);
const writes = (sent: readonly SentRequest[]) => sent.filter(({ method }) => method !== "GET");

beforeEach(() => {
  jest.clearAllMocks();
  mockRouter.canGoBack.mockReturnValue(true);
});

describe("ProposalEditorScreen: a new proposal", () => {
  it("saves it as a draft in paise, then goes on with that draft on the same page", async () => {
    let saved: HotelProposalInternalView | null = null;
    const sent = await renderEditor(() => (saved ? [saved] : []), {
      routes: {
        [CREATE]: () => {
          saved = proposalFixture({ lines: [] });
          return ok(saved);
        },
      },
    });
    expect(await screen.findByText(/Not saved yet\.$/)).toBeOnTheScreen();
    expect(await button("Save the draft")).toBeDisabled();
    await type("proposal-client-total", "18,50,000");
    expect(await button("Save the draft")).toBeDisabled();
    await type("proposal-internal-total", "1700000");
    await press("Save the draft");
    expect(await screen.findByText("Draft 1 saved")).toBeOnTheScreen();
    expect(writes(sent)).toEqual([
      {
        method: "POST",
        path: "/consultancy-admin/proposals",
        body: {
          enquiryId: ENQUIRY_ID,
          validUntil: null,
          clientTotal: { minor: 185_000_000, currency: "INR" },
          internalTotal: { minor: 170_000_000, currency: "INR" },
          lines: [],
        },
      },
    ]);
    expect(mockRouter.setParams).toHaveBeenCalledWith({ version: PROPOSAL_ID });
    // Nothing is left to save, so the gold button is the send now.
    expect(await button("Send version 1 to Ananya Sharma")).toBeOnTheScreen();
  });

  it("says why the draft was refused, and keeps what was typed", async () => {
    const refusal = { code: "forbidden", message: "This enquiry is not yours to price" };
    await renderEditor(() => [], {
      routes: { [CREATE]: () => jsonResponse({ error: refusal }, 403) },
    });
    await screen.findByTestId("proposal-client-total");
    await type("proposal-client-total", "1850000");
    await type("proposal-internal-total", "1700000");
    await press("Save the draft");
    expect(await screen.findByText("This enquiry is not yours to price")).toBeOnTheScreen();
    expect(screen.getByTestId("proposal-client-total")).toHaveDisplayValue("1850000");
    expect(mockRouter.setParams).not.toHaveBeenCalled();
  });
});

describe("ProposalEditorScreen: a saved draft", () => {
  it("opens with the saved terms and sends the whole draft back, changed", async () => {
    let clientMinor = 185_000_000;
    const draft = () =>
      proposalFixture({ clientTotal: { minor: clientMinor, currency: "INR" as const } });
    const sent = await renderEditor(() => [draft()], {
      version: PROPOSAL_ID,
      routes: {
        [UPDATE]: () => {
          clientMinor = 190_000_000;
          return ok(draft());
        },
      },
    });
    expect(await screen.findByTestId("proposal-client-total")).toHaveDisplayValue("1850000");
    expect(screen.getByTestId("proposal-internal-total")).toHaveDisplayValue("1700000");
    expect(screen.getByTestId("proposal-valid-until")).toHaveDisplayValue("31 Jan 2099");
    expect(within(screen.getByTestId("proposal-line-1")).getByText("Deluxe rooms, 3 nights"));

    await type("proposal-client-total", "1900000");
    // Something is unsaved: it cannot be sent before it is saved.
    expect(screen.queryByRole("button", { name: /^Send version/ })).toBeNull();
    await press("Save changes");
    expect(await button("Send version 1 to Ananya Sharma")).toBeOnTheScreen();
    expect(writes(sent)[0]).toMatchObject({ method: "PATCH" });
    expect(writes(sent)[0]?.body).toEqual({
      validUntil: "2099-01-31",
      clientTotal: { minor: 190_000_000, currency: "INR" },
      internalTotal: { minor: 170_000_000, currency: "INR" },
      lines: [
        {
          itemType: "room_rate",
          description: "Deluxe rooms, 3 nights",
          quantity: 60,
          unitAmount: { minor: 1_200_000, currency: "INR" },
          totalAmount: { minor: 72_000_000, currency: "INR" },
          clientVisible: true,
        },
        {
          itemType: "service_charge",
          description: "Hotel commission",
          quantity: 1,
          unitAmount: { minor: 9_000_000, currency: "INR" },
          totalAmount: { minor: 9_000_000, currency: "INR" },
          clientVisible: false,
        },
      ],
    });
  });

  it("says why a draft with a passed last day can't be saved, until a later day is given (D-264)", async () => {
    const hint = "The valid-until day has passed. Enter today or a later day, or leave it blank.";
    await renderEditor(() => [proposalFixture({ validUntil: "2020-01-31" })], {
      version: PROPOSAL_ID,
    });
    expect(await screen.findByText(hint)).toBeOnTheScreen();
    expect(screen.getByTestId("send-check-validity")).toHaveAccessibleName(
      "It says how long the offer holds: not yet",
    );
    await type("proposal-client-total", "1900000");
    expect(await button("Save changes")).toBeDisabled();
    await type("proposal-valid-until", "2099-01-31");
    expect(screen.queryByText(hint)).toBeNull();
    expect(await button("Save changes")).toBeEnabled();
  });

  it("leaves the internal total alone when the reader cannot see it", async () => {
    const sent = await renderEditor(() => [proposalWithoutGrant()], {
      version: PROPOSAL_ID,
      routes: { [UPDATE]: () => ok(proposalWithoutGrant()) },
    });
    await screen.findByTestId("proposal-client-total");
    expect(screen.queryByTestId("proposal-internal-total")).toBeNull();
    expect(screen.queryByText(uiCopy.internalPanel.label)).toBeNull();
    await type("proposal-client-total", "1900000");
    await press("Save changes");
    await waitFor(() => expect(writes(sent)).toHaveLength(1));
    expect(writes(sent)[0]?.body).not.toHaveProperty("internalTotal");
  });

  it("sends an unchanged draft and goes back to the enquiry", async () => {
    let status: HotelProposalInternalView["status"] = "draft";
    const sent = await renderEditor(() => [proposalFixture({ status })], {
      version: PROPOSAL_ID,
      routes: {
        [SHARE]: () => {
          status = "shared";
          return ok(proposalFixture({ status }));
        },
      },
    });
    await press("Send version 1 to Ananya Sharma");
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1));
    expect(writes(sent).map(({ path }) => path)).toEqual([
      `/consultancy-admin/proposals/${PROPOSAL_ID}/share`,
    ]);
  });
});

describe("ProposalEditorScreen: leaving", () => {
  it("goes straight back while nothing is unsaved, to the enquiry's address after a link", async () => {
    await renderEditor(() => []);
    await screen.findByTestId("proposal-client-total");
    await fireEvent.press(screen.getByLabelText("Back to the enquiry"));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    mockRouter.canGoBack.mockReturnValue(false);
    await fireEvent.press(screen.getByLabelText("Back to the enquiry"));
    expect(mockRouter.replace).toHaveBeenCalledWith(`/enquiries/${ENQUIRY_ID}`);
  });

  it("asks before what is written is lost", async () => {
    await renderEditor(() => []);
    await screen.findByTestId("proposal-client-total");
    await type("proposal-client-total", "1850000");
    await fireEvent.press(screen.getByLabelText("Back to the enquiry"));
    expect(screen.getByText("Leave without saving?")).toBeOnTheScreen();
    expect(mockRouter.back).not.toHaveBeenCalled();
    await press("Keep writing");
    expect(screen.getByTestId("proposal-client-total")).toHaveDisplayValue("1850000");
    await fireEvent.press(screen.getByLabelText("Back to the enquiry"));
    await press("Leave it");
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });
});

describe("ProposalEditorScreen: nothing to write", () => {
  it("will not change a version the client has", async () => {
    await renderEditor(() => [proposalFixture({ status: "shared" })], { version: PROPOSAL_ID });
    expect(await screen.findByText("Version 1 has been sent")).toBeOnTheScreen();
    expect(screen.queryByTestId("proposal-client-total")).toBeNull();
  });

  it("opens the draft that stands instead of starting a second", async () => {
    await renderEditor(() => [proposalFixture()]);
    expect(await screen.findByText("Draft 1 is already started")).toBeOnTheScreen();
    await press("Open draft 1");
    expect(mockRouter.replace).toHaveBeenCalledWith(
      `/enquiries/${ENQUIRY_ID}/proposal?version=${PROPOSAL_ID}`,
    );
  });

  it("says when the version is not there", async () => {
    await renderEditor(() => [], { version: PROPOSAL_ID });
    expect(await screen.findByText("This proposal isn’t here")).toBeOnTheScreen();
  });

  it("shows a role without proposals, and a missing enquiry, their own words", async () => {
    await renderEditor(() => [], { routes: { [PROPOSALS]: () => failure("forbidden", 403) } });
    expect(await screen.findByText("Not available for your role")).toBeOnTheScreen();
    await screen.unmount();
    const enquiry = `GET /consultancy-admin/enquiries/${ENQUIRY_ID}`;
    await renderEditor(() => [], { routes: { [enquiry]: () => failure("not_found", 404) } });
    expect(await screen.findByText("Enquiry not found")).toBeOnTheScreen();
  });
});
