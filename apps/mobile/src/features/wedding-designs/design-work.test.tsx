import { pickFile } from "@ampm/ui";
import type * as UiModule from "@ampm/ui";
import type { DesignDetail, MeResponse } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor } from "../../test/render";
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
import { DesignScreen } from "./design-screen";
import {
  AWAY,
  DESIGNS,
  designsApi,
  DRAFTED,
  NEW_PICTURE_ID,
  NOT_STARTED,
  pictureFixture,
  versionFixture,
  WAITING_VERSION,
  WITH_FAMILY,
} from "./wedding-designs.test-utils";

/* What is done with a design on its own page (TW-40, D-336): each button, and what it sends. */

const mockBack = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: mockBack,
    replace: jest.fn(),
    canGoBack: () => true,
  }),
}));
jest.mock("@ampm/ui", () => ({
  ...jest.requireActual<typeof UiModule>("@ampm/ui"),
  pickFile: jest.fn(),
}));

const chitrasMe = (): MeResponse => weddingsMe(["CD"], ON_IT);
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
/** Presses the button of that name in the sheet, which comes after the page's own. */
const confirm = async (name: string) => {
  const last = (await screen.findAllByRole("button", { name })).at(-1);
  if (last) await fireEvent.press(last);
};
const own = ({ id }: DesignDetail) => `${DESIGNS}/${id}`;
const DRAFT = versionFixture();
const ofDraft = `${own(DRAFTED)}/versions/${DRAFT.id}`;
/** What was sent, as "METHOD path" with its body. */
const sentBy = (api: WeddingsApi) =>
  written(api).map(({ method, path, body }) => [`${method} ${path}`, body]);

async function open(design: DesignDetail, api = designsApi(chitrasMe(), [design])) {
  await renderWithApi(<DesignScreen projectId={WEDDING_ID} designId={design.id} />, api.fetch);
  await screen.findByRole("header", { name: design.title });
  return api;
}

beforeEach(() => {
  setToday(TODAY);
  mockBack.mockClear();
  jest.mocked(pickFile).mockReset();
});

describe("a version in the making", () => {
  it("starts the next one with what changed, and looks at it", async () => {
    const api = await open(WITH_FAMILY);
    await press("design-start");
    await type("design-summary", " The canopy is ivory now ");
    await press("design-words-submit");
    expect(await screen.findByText("Version 3 is started")).toBeOnTheScreen();
    expect(sentBy(api)).toEqual([
      [`POST ${own(WITH_FAMILY)}/versions`, { summary: "The canopy is ivory now" }],
    ]);
  });

  it("starts the first with no words, which can come later", async () => {
    const api = await open(NOT_STARTED);
    await press("design-start");
    expect(await screen.findByText("What it shows")).toBeOnTheScreen();
    await press("design-words-submit");
    await waitFor(() =>
      expect(sentBy(api)).toEqual([[`POST ${own(NOT_STARTED)}/versions`, { summary: null }]]),
    );
  });

  it("changes a draft's words, and sends nothing when they stay the same", async () => {
    const api = await open(DRAFTED);
    await press("design-write");
    await press("design-words-submit");
    await waitFor(() => expect(screen.queryByTestId("design-summary")).toBeNull());
    expect(written(api)).toEqual([]);
    await press("design-write");
    await type("design-summary", "Six poles, all white");
    await press("design-words-submit");
    await waitFor(() =>
      expect(sentBy(api)).toEqual([[`PATCH ${ofDraft}`, { summary: "Six poles, all white" }]]),
    );
  });
});

describe("the pictures of a draft", () => {
  const picked = { file: new Blob(["bytes"]), mimeType: "image/jpeg", name: "gate.jpg" };

  it("writes one down with what is said of it, then sends its bytes", async () => {
    jest.mocked(pickFile).mockResolvedValue({ ...picked, sizeBytes: 5 });
    const api = await open(DRAFTED);
    await press("picture-add");
    expect(screen.getByTestId("version-picture-submit")).toBeDisabled();
    await press("version-picture-choose");
    expect(await screen.findByText("gate.jpg")).toBeOnTheScreen();
    await type("version-picture-caption", "From the gate");
    await press("version-picture-submit");
    expect(await screen.findByText("Picture added")).toBeOnTheScreen();
    expect(sentBy(api)).toEqual([
      [
        `POST ${ofDraft}/pictures`,
        { mimeType: "image/jpeg", sizeBytes: 5, caption: "From the gate", rightsStatus: "owned" },
      ],
      [`POST ${ofDraft}/pictures/${NEW_PICTURE_ID}/upload`, picked.file],
    ]);
    expect(jest.mocked(pickFile)).toHaveBeenCalledWith("image/jpeg,image/png,image/webp");
  });

  it("refuses a file over the limit before anything is sent", async () => {
    jest.mocked(pickFile).mockResolvedValue({ ...picked, sizeBytes: 5e9 });
    const api = await open(DRAFTED);
    await press("picture-add");
    await press("version-picture-choose");
    expect(await screen.findByText(/MB limit$/)).toBeOnTheScreen();
    expect(screen.getByTestId("version-picture-submit")).toBeDisabled();
    expect(written(api)).toEqual([]);
  });

  it("changes what is said of one, and only that", async () => {
    const api = await open(DRAFTED);
    await press("picture-change");
    await type("version-picture-caption", "From the lake");
    await press("version-picture-save");
    const path = `${ofDraft}/pictures/${pictureFixture().id}`;
    await waitFor(() =>
      expect(sentBy(api)).toEqual([[`PATCH ${path}`, { caption: "From the lake" }]]),
    );
  });

  it("asks before one is taken off", async () => {
    const api = await open(DRAFTED);
    await press("picture-remove");
    expect(await screen.findByText("Take “From the lawn” off?")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    await confirm("Take it off");
    const path = `${ofDraft}/pictures/${pictureFixture().id}`;
    await waitFor(() => expect(sentBy(api)).toEqual([[`DELETE ${path}`, undefined]]));
  });
});

describe("with the family", () => {
  it("shares a draft with the usual time to answer, and says what takes whose place", async () => {
    const design = {
      ...WITH_FAMILY,
      versions: [versionFixture({ versionNumber: 3 }), WAITING_VERSION],
    };
    const api = await open(design);
    await fireEvent.press(await screen.findByRole("radio", { name: /^Version 3, / }));
    await press("design-share");
    expect(await screen.findByText(/It takes the place of version 2/)).toBeOnTheScreen();
    await press("share-version-submit");
    expect(await screen.findByText("The family is asked about Sangeet stage")).toBeOnTheScreen();
    expect(sentBy(api)).toEqual([[`POST ${own(design)}/versions/${DRAFT.id}/share`, {}]]);
  });

  it("keeps the sheet when the server refuses, with the server's words", async () => {
    const message = "Nobody of the family can say yes yet";
    const routes = { [`${ofDraft}/share`]: () => failure("conflict", 409, message) };
    await open(DRAFTED, designsApi(priyasMe(), [DRAFTED], routes));
    await press("design-share");
    await press("share-version-submit");
    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(screen.getByTestId("share-version-submit")).toBeOnTheScreen();
  });

  it("asks before one is taken back", async () => {
    const api = await open(WITH_FAMILY);
    await press("design-take-back");
    expect(await screen.findByText("Take version 2 back?")).toBeOnTheScreen();
    await confirm("Take it back");
    const path = `${own(WITH_FAMILY)}/versions/${WAITING_VERSION.id}/withdraw`;
    await waitFor(() => expect(sentBy(api)).toEqual([[`POST ${path}`, undefined]]));
  });
});

describe("the design itself", () => {
  it("sends only what was changed of it", async () => {
    const api = await open(DRAFTED);
    await press("design-edit");
    await type("design-title", "The invitation");
    await press("design-submit");
    await waitFor(() =>
      expect(sentBy(api)).toEqual([[`PATCH ${own(DRAFTED)}`, { title: "The invitation" }]]),
    );
  });

  it("is put away on a yes, and brought back at once", async () => {
    const api = await open(DRAFTED);
    await press("design-put-away");
    await confirm("Put it away");
    await waitFor(() => expect(sentBy(api)).toEqual([[`POST ${own(DRAFTED)}/archive`, undefined]]));
  });

  it("comes back from being put away without a question", async () => {
    const api = await open(AWAY);
    await confirm("Bring it back");
    await waitFor(() => expect(sentBy(api)).toEqual([[`POST ${own(AWAY)}/restore`, undefined]]));
  });

  it("goes with its pictures when it is deleted, and the page with it", async () => {
    const api = await open(DRAFTED);
    await press("design-delete");
    await confirm("Delete the design");
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(sentBy(api)).toEqual([[`DELETE ${own(DRAFTED)}`, undefined]]);
  });

  it("deletes the draft alone when that is asked", async () => {
    const api = await open(DRAFTED);
    await press("design-drop");
    await confirm("Delete version 1");
    await waitFor(() => expect(sentBy(api)).toEqual([[`DELETE ${ofDraft}`, undefined]]));
    expect(mockBack).not.toHaveBeenCalled();
  });

  it("keeps a note for the team on the version that is looked at", async () => {
    const api = await open(DRAFTED);
    await type("design-note-field", "Check the names");
    await press("design-note-send");
    await waitFor(() =>
      expect(sentBy(api)).toEqual([[`POST ${ofDraft}/notes`, { body: "Check the names" }]]),
    );
  });
});
