import type { InvitationDetail } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor } from "../../test/render";
import { pictureFixture } from "../wedding-designs/wedding-designs.test-utils";
import { ON_IT } from "../wedding-functions/wedding-functions.test-utils";
import {
  failure,
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsMe,
  written,
  type WeddingsApi,
} from "../weddings/weddings.test-utils";
import { InvitationScreen } from "./invitation-screen";
import {
  AWAY,
  DRAFTED,
  EACH_SIDE,
  INVITATIONS,
  invitationsApi,
  NOT_WRITTEN,
  versionFixture,
  WAITING_VERSION,
  WITH_FAMILY,
} from "./wedding-invitations.test-utils";

/* What is done with an invitation on its own page (TW-41, D-338): each button, and what it sends. */

const mockBack = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: mockBack,
    replace: jest.fn(),
    canGoBack: () => true,
  }),
}));

const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
/** Presses the button of that name in the sheet, which comes after the page's own. */
const confirm = async (name: string) => {
  const last = (await screen.findAllByRole("button", { name })).at(-1);
  if (last) await fireEvent.press(last);
};
const own = ({ id }: InvitationDetail) => `${INVITATIONS}/${id}`;
const DRAFT = versionFixture();
const ofDraft = `${own(DRAFTED)}/versions/${DRAFT.id}`;
/** What was sent, as "METHOD path" with its body. */
const sentBy = (api: WeddingsApi) =>
  written(api).map(({ method, path, body }) => [`${method} ${path}`, body]);

const superAdmin = () => weddingsMe(["SA"], ON_IT);
async function open(
  invitation: InvitationDetail,
  api = invitationsApi(superAdmin(), [invitation]),
) {
  await renderWithApi(
    <InvitationScreen projectId={WEDDING_ID} invitationId={invitation.id} />,
    api.fetch,
  );
  await screen.findByRole("header", { name: invitation.title });
  return api;
}

beforeEach(() => {
  setToday(TODAY);
  mockBack.mockClear();
});

describe("the words", () => {
  it("begin the first version, the same for all", async () => {
    const api = await open(NOT_WRITTEN);
    await press("invitation-start");
    await type("invitation-words-both", " One week to go! ");
    // Nothing to begin its pictures with.
    expect(screen.queryByTestId("invitation-pictures-from")).toBeNull();
    await press("words-submit");
    expect(await screen.findByText("Version 1 is started")).toBeOnTheScreen();
    const body = {
      summary: null,
      words: [{ side: "both", text: "One week to go!" }],
      picturesFrom: "nothing",
    };
    expect(sentBy(api)).toEqual([[`POST ${own(NOT_WRITTEN)}/versions`, body]]);
  });

  it("start the next version as they were, with the pictures there were", async () => {
    const api = await open(WITH_FAMILY);
    await press("invitation-start");
    expect(await screen.findByTestId("invitation-words-bride")).toHaveDisplayValue(
      EACH_SIDE[0].text,
    );
    expect(screen.getByTestId("invitation-pictures-from")).toHaveTextContent(/version 2/);
    await type("invitation-words-groom", "The Mehtas of Jaipur invite you.");
    await type("invitation-summary", "The groom’s side is put right.");
    await press("words-submit");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]?.body).toEqual({
      summary: "The groom’s side is put right.",
      words: [EACH_SIDE[0], { side: "groom", text: "The Mehtas of Jaipur invite you." }],
      picturesFrom: "version_before",
    });
  });

  it("become one for each side without being written twice", async () => {
    const api = await open(DRAFTED);
    await press("invitation-write");
    await fireEvent.press(await screen.findByRole("tab", { name: "One for each side" }));
    expect(screen.getByTestId("invitation-words-groom")).toHaveDisplayValue(
      "Join us in Udaipur in January.",
    );
    await type("invitation-words-bride", "The Sharmas invite you.");
    await press("words-submit");
    const words = [
      { side: "bride", text: "The Sharmas invite you." },
      { side: "groom", text: "Join us in Udaipur in January." },
    ];
    await waitFor(() => expect(sentBy(api)).toEqual([[`PATCH ${ofDraft}`, { words }]]));
  });

  it("send nothing when nothing was changed", async () => {
    const api = await open(DRAFTED);
    await press("invitation-write");
    await press("words-submit");
    await waitFor(() => expect(screen.queryByTestId("words-submit")).toBeNull());
    expect(written(api)).toEqual([]);
  });
});

describe("with the family", () => {
  it("shares a draft, and says that a yes sends nothing (AC-09.7)", async () => {
    const api = await open(DRAFTED);
    await press("invitation-share");
    expect(
      await screen.findByText(/^They see the words and the picture, .*sends nothing to the guests/),
    ).toBeOnTheScreen();
    await press("share-version-submit");
    expect(await screen.findByText("The family is asked about Sangeet card")).toBeOnTheScreen();
    expect(sentBy(api)).toEqual([[`POST ${ofDraft}/share`, {}]]);
  });

  it("goes without a picture too, and says so", async () => {
    const versions = [versionFixture({ words: [...EACH_SIDE], pictures: [] })];
    await open({ ...DRAFTED, versions });
    await press("invitation-share");
    expect(
      await screen.findByText(/^They see the words for both sides without a picture/),
    ).toBeOnTheScreen();
    expect(screen.getByTestId("share-version-submit")).toBeEnabled();
  });

  it("keeps the sheet when the server refuses, with the server's words", async () => {
    const message = "Nobody of the family can say yes yet";
    const routes = { [`${ofDraft}/share`]: () => failure("conflict", 409, message) };
    await open(DRAFTED, invitationsApi(priyasMe(), [DRAFTED], routes));
    await press("invitation-share");
    await press("share-version-submit");
    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(screen.getByTestId("share-version-submit")).toBeOnTheScreen();
  });

  it("asks before one is taken back", async () => {
    const api = await open(WITH_FAMILY);
    await press("invitation-take-back");
    expect(await screen.findByText("Take version 2 back?")).toBeOnTheScreen();
    await confirm("Take it back");
    const path = `${own(WITH_FAMILY)}/versions/${WAITING_VERSION.id}/withdraw`;
    await waitFor(() => expect(sentBy(api)).toEqual([[`POST ${path}`, undefined]]));
  });
});

describe("the invitation itself", () => {
  it("sends only what was changed of it", async () => {
    const api = await open(DRAFTED);
    await press("invitation-edit");
    await press("invitation-channel-print");
    await press("invitation-submit");
    await waitFor(() =>
      expect(sentBy(api)).toEqual([[`PATCH ${own(DRAFTED)}`, { channels: ["whatsapp"] }]]),
    );
  });

  it("is put away on a yes", async () => {
    const api = await open(DRAFTED);
    await press("invitation-put-away");
    await confirm("Put it away");
    await waitFor(() => expect(sentBy(api)).toEqual([[`POST ${own(DRAFTED)}/close`, undefined]]));
  });

  it("comes back from being put away without a question", async () => {
    const api = await open(AWAY);
    await confirm("Bring it back");
    await waitFor(() => expect(sentBy(api)).toEqual([[`POST ${own(AWAY)}/reopen`, undefined]]));
  });

  it("goes when it is deleted, and the page with it", async () => {
    const api = await open(DRAFTED);
    await press("invitation-delete");
    await confirm("Delete the invitation");
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(sentBy(api)).toEqual([[`DELETE ${own(DRAFTED)}`, undefined]]);
  });

  it("loses the draft alone, or a picture alone, when that is asked", async () => {
    const api = await open(DRAFTED);
    await press("picture-remove");
    await confirm("Take it off");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    await press("invitation-drop");
    await confirm("Delete version 1");
    await waitFor(() => expect(written(api)).toHaveLength(2));
    expect(sentBy(api).map(([path]) => path)).toEqual([
      `DELETE ${ofDraft}/pictures/${pictureFixture().id}`,
      `DELETE ${ofDraft}`,
    ]);
  });
});
