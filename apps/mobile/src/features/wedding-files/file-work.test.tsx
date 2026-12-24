import type { MeResponse } from "@ampm/core";
import { pickFile } from "@ampm/ui";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor } from "../../test/render";
import {
  failure,
  ok,
  priyasMe,
  renderWithApi,
  TODAY,
  weddingFixture,
  written,
} from "../weddings/weddings.test-utils";
import { WeddingFiles } from "./wedding-files";
import {
  EVERY,
  FILES,
  filesApi,
  GUEST_LIST,
  NEWER_SEATING,
  SHARED_MENU,
  TEAM_ONLY_PLAN,
  type FilesAnswers,
} from "./wedding-files.test-utils";

/* What is done with a wedding's files (TW-44, D-339): each button, and what it sends. */

jest.mock("@ampm/ui", () => ({ ...jest.requireActual("@ampm/ui"), pickFile: jest.fn() }));
const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const openFile = async (title: string) =>
  fireEvent.press(await screen.findByRole("button", { name: new RegExp(`^${title}, `) }));
const picks = (name: string, mimeType = "application/pdf") => {
  const file = new Blob(["%PDF-1.4"]);
  jest.mocked(pickFile).mockResolvedValueOnce({ file, mimeType, sizeBytes: 2_400_000, name });
  return file;
};

async function show(answers: FilesAnswers = {}, me: MeResponse = priyasMe()) {
  const api = filesApi(me, EVERY, answers);
  await renderWithApi(<WeddingFiles wedding={weddingFixture()} />, api.fetch);
  const sent = () => written(api).map(({ method, path }) => `${method} ${path}`);
  return { api, sent };
}

beforeEach(() => {
  setToday(TODAY);
  jest.mocked(pickFile).mockReset();
});

describe("a new file", () => {
  it("is sent with what it is and its name, for the team alone", async () => {
    const { api } = await show();
    const file = picks("welcome-dinner_menu.pdf");
    await press("file-add");
    expect(await screen.findByText(/^Only the team opens it until/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("radio", { name: "Food menu" }));
    await press("send-file-choose");
    expect(await screen.findByDisplayValue("Welcome dinner menu")).toBeOnTheScreen();
    await press("send-file-submit");
    expect(await screen.findByText("Welcome dinner menu is with the wedding")).toBeOnTheScreen();
    const [sent] = written(api);
    expect(sent).toMatchObject({ method: "POST", path: FILES, body: file });
    expect(Object.fromEntries(sent?.query ?? [])).toEqual({
      type: "menu",
      title: "Welcome dinner menu",
    });
  });

  it("asks for what is missing, and sends nothing until it is there", async () => {
    const { sent } = await show();
    await press("file-add");
    await press("send-file-submit");
    expect(await screen.findByText("Choose what it is")).toBeOnTheScreen();
    expect(screen.getByTestId("send-file-error")).toHaveTextContent("Choose a file");
    expect(screen.getByText("Give it a name")).toBeOnTheScreen();
    expect(sent()).toEqual([]);
  });

  it("says under it what the server has against it, and stays open", async () => {
    const refusal = failure("unsupported_file_type", 415, "This isn’t a file AMPM can keep");
    await show({
      routes: {
        [FILES]: (init) => (init?.method === "POST" ? refusal : ok({ items: EVERY })),
      },
    });
    picks("menu.pdf");
    await press("file-add");
    await fireEvent.press(await screen.findByRole("radio", { name: "Food menu" }));
    await press("send-file-choose");
    expect(await screen.findByDisplayValue("Menu")).toBeOnTheScreen();
    await press("send-file-submit");
    expect(await screen.findByTestId("send-file-error")).toBeOnTheScreen();
    expect(screen.getByTestId("send-file-submit")).toBeOnTheScreen();
  });

  it("is added from the website, where the phone has no way to choose one", async () => {
    await show();
    jest.mocked(pickFile).mockResolvedValueOnce(null);
    await press("file-add");
    await press("send-file-choose");
    expect(await screen.findByText("Add files from the website")).toBeOnTheScreen();
  });
});

describe("a file that is here", () => {
  it("is shared with the family, who can open it then", async () => {
    const after = [{ ...TEAM_ONLY_PLAN, familyVersion: 1 }];
    const { sent } = await show({ after });
    await openFile(TEAM_ONLY_PLAN.title);
    await press("file-share");
    expect(await screen.findByText("The family can open Sangeet floor plan now")).toBeOnTheScreen();
    expect(sent()).toEqual([`POST ${FILES}/${TEAM_ONLY_PLAN.id}/share`]);
    expect(await screen.findByText("The family")).toBeOnTheScreen();
  });

  it("is taken back from them", async () => {
    const { sent } = await show();
    await openFile(SHARED_MENU.title);
    expect(screen.queryByTestId("file-share")).toBeNull();
    await press("file-take-back");
    await waitFor(() => expect(sent()).toEqual([`POST ${FILES}/${SHARED_MENU.id}/take-back`]));
  });

  it("has a newer version put in its place, which the family doesn't get by itself", async () => {
    const { api } = await show();
    picks("anything.pdf");
    await openFile(NEWER_SEATING.title);
    expect(await screen.findByText("Share version 2")).toBeOnTheScreen();
    await press("file-replace");
    expect(
      await screen.findByText("The family goes on opening version 1 until this one is shared."),
    ).toBeOnTheScreen();
    // What it is stays, so it isn't asked again.
    expect(screen.queryByTestId("send-file-type")).toBeNull();
    await press("send-file-choose");
    await press("send-file-submit");
    expect(await screen.findByText("Version 3 of Seating is with the wedding")).toBeOnTheScreen();
    expect(Object.fromEntries(written(api)[0]?.query ?? [])).toEqual({
      type: "floor_plan",
      title: "Seating",
      replaces: NEWER_SEATING.id,
    });
  });

  it("goes after a yes, which says who loses it", async () => {
    const { sent } = await show({ after: [SHARED_MENU] });
    await openFile(GUEST_LIST.title);
    // The family's own stays as they sent it.
    expect(screen.queryByTestId("file-replace")).toBeNull();
    expect(screen.queryByTestId("file-take-back")).toBeNull();
    await press("file-remove");
    expect(await screen.findByText(/^The family sent it, and won’t find it/)).toBeOnTheScreen();
    expect(sent()).toEqual([]);
    const yes = (await screen.findAllByRole("button", { name: "Take it off" })).at(-1);
    if (yes) await fireEvent.press(yes);
    expect(await screen.findByText("Our side is off this wedding")).toBeOnTheScreen();
    expect(sent()).toEqual([`DELETE ${FILES}/${GUEST_LIST.id}`]);
  });
});
