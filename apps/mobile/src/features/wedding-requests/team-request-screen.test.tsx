import { formRound } from "@ampm/ui/testing";

import { failure, ok } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  renderWithApi,
  TODAY,
  weddingsMe,
  written,
  type WeddingsApi,
} from "../weddings/weddings.test-utils";
import { TeamRequestScreen } from "./team-request-screen";
import {
  ANSWERED,
  LINE,
  NOTE,
  PARKING,
  PARKING_TAKEN,
  pathOf,
  queueApi,
  readOnly,
  SONGS,
  ZOYA,
} from "./wedding-requests.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => false,
  }),
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const write = async (words: string) =>
  fireEvent.changeText(await screen.findByTestId("request-answer-words"), words);
/** Chooses what the words do. */
const next = async (label: string) => {
  await press("request-answer-next");
  await fireEvent.press(await screen.findByRole("radio", { name: label }));
};
const hasNone = (...testIDs: readonly string[]) => {
  for (const testID of testIDs) expect(screen.queryByTestId(testID)).toBeNull();
};
const wrote = async (api: WeddingsApi) => {
  await waitFor(() => expect(written(api).length).toBeGreaterThan(0));
  return written(api).map(({ method, path, body }) => [method, path.split("/").at(-1), body]);
};

async function open(request = PARKING_TAKEN, answers: Parameters<typeof queueApi>[1] = {}) {
  const api = queueApi([request], answers);
  await renderWithApi(<TeamRequestScreen requestId={request.id} />, api.fetch);
  await screen.findByTestId("request-said");
  return api;
}

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
});

describe("one request, for the team (TW-42, D-321)", () => {
  it.each([1440, 390])(
    "shows what was said, where it stands and the notes at %i",
    async (width) => {
      mockWindow.width = width;
      await open(PARKING_TAKEN, { lines: [LINE], notes: [NOTE] });
      expect(screen.getByRole("header", { name: PARKING.title })).toBeOnTheScreen();
      expect(screen.getByText("Request 4, Ananya & Kabir")).toBeOnTheScreen();
      expect(screen.getByText(PARKING.description)).toBeOnTheScreen();
      expect(await screen.findByText(LINE.body)).toBeOnTheScreen();
      expect(screen.getByTestId("request-status")).toHaveTextContent("Being checked");
      const facts = within(screen.getByTestId("request-facts"));
      expect(facts.getByText("The hotel")).toBeOnTheScreen();
      expect(screen.getByTestId("request-give")).toHaveTextContent("Priya Manager");
      expect(await facts.findByTestId("request-open-wedding")).toBeOnTheScreen();
      expect(await screen.findByLabelText("Note for the team, 1")).toBeOnTheScreen();
      await press("request-to-team");
      hasNone("request-answer");
      const notes = within(screen.getByTestId("request-notes"));
      expect(await notes.findByText(NOTE.body)).toBeOnTheScreen();
      expect(notes.getByText("Zoya Creative, yesterday")).toBeOnTheScreen();
      expect(notes.getByText("Only the team sees this")).toBeOnTheScreen();
    },
  );

  it("offers no answer before somebody has it", async () => {
    await open(PARKING);
    expect(screen.getByLabelText(`Take it, “${PARKING.title}”`)).toBeOnTheScreen();
    expect(screen.getByText(/Nobody has it yet\. Take it to answer/)).toBeOnTheScreen();
    hasNone("request-answer");
  });

  it("sends an answer with its words, and asks for them first", async () => {
    const answered = { ...ANSWERED, id: PARKING.id };
    const api = await open(PARKING_TAKEN, {
      routes: { [`${pathOf(PARKING)}/status`]: () => ok(answered) },
    });
    expect(screen.getByRole("button", { name: "Send to Ananya" })).toBeOnTheScreen();
    await press("request-answer-send");
    expect(await screen.findByText("Write the answer")).toBeOnTheScreen();
    expect(written(api)).toHaveLength(0);
    await write("  Yes, at the west gate. ");
    await press("request-answer-send");
    expect(await screen.findByText("Your answer is with them")).toBeOnTheScreen();
    expect(await wrote(api)).toEqual([
      ["POST", "status", { status: "answered", message: "Yes, at the west gate." }],
    ]);
    expect(screen.getByTestId("request-answer-words")).toHaveProp("value", "");
  });

  it("keeps all its buttons with the box, for a phone's keyboard", async () => {
    await open();
    const form = within(formRound(await screen.findByTestId("request-answer-words")));
    expect(form.getByTestId("request-answer-next")).toBeOnTheScreen();
    expect(form.getByTestId("request-answer-send")).toBeOnTheScreen();
  });

  it("writes to the family without moving it", async () => {
    const api = await open(PARKING_TAKEN, {
      routes: {
        [`${pathOf(PARKING)}/messages`]: (init) =>
          init?.method === "POST" ? ok(LINE) : ok({ items: [], nextCursor: null }),
      },
    });
    await write("We asked the hotel.");
    await next("We’re checking");
    await press("request-answer-send");
    expect(await wrote(api)).toEqual([["POST", "messages", { body: "We asked the hotel." }]]);
  });

  it("says yes to a change only once that is chosen", async () => {
    const promised = { ...readOnly(SONGS), status: "accepted" as const };
    const api = await open(SONGS, {
      routes: { [`${pathOf(SONGS)}/status`]: () => ok(promised) },
    });
    expect(screen.getByTestId("request-answer-next")).toHaveTextContent("We’re checking");
    await write("Yes, two more.");
    await next("Say yes");
    await press("request-answer-send");
    expect(await wrote(api)).toEqual([
      ["POST", "status", { status: "accepted", message: "Yes, two more." }],
    ]);
  });

  it("keeps the words when they can't be sent, and says why", async () => {
    await open(PARKING_TAKEN, {
      routes: {
        [`${pathOf(PARKING)}/status`]: () => failure("conflict", 409, "Zoya has it now"),
      },
    });
    await write("Yes");
    await press("request-answer-send");
    expect(await screen.findByText("Zoya has it now")).toBeOnTheScreen();
    expect(screen.getByTestId("request-answer-words")).toHaveProp("value", "Yes");
  });

  it("asks before it closes one, and still says so once there is no box", async () => {
    const closed = { ...readOnly(ANSWERED), status: "closed" as const };
    const state = { closed: false };
    const api = await open(ANSWERED, {
      routes: {
        [pathOf(ANSWERED)]: () => ok(state.closed ? closed : ANSWERED),
        [`${pathOf(ANSWERED)}/status`]: () => {
          state.closed = true;
          return ok(closed);
        },
      },
    });
    await next("Close it");
    await press("request-answer-send");
    expect(written(api)).toHaveLength(0);
    const sheet = within(await screen.findByTestId("request-close"));
    await fireEvent.press(sheet.getByRole("button", { name: "Close it" }));
    expect(await screen.findByText("The request is closed")).toBeOnTheScreen();
    expect(await wrote(api)).toEqual([["POST", "status", { status: "closed" }]]);
    await waitFor(() => hasNone("request-answer"));
  });

  it("gives it to somebody else", async () => {
    const theirs = { ...readOnly(SONGS), takenBy: ZOYA };
    const api = await open(SONGS, { routes: { [`${pathOf(SONGS)}/give`]: () => ok(theirs) } });
    await press("request-give");
    await press("request-give-submit");
    expect(await screen.findByText("Choose who it is")).toBeOnTheScreen();
    await press("request-give-who");
    expect(await screen.findByText("Not on this wedding’s team")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText(ZOYA.name));
    await press("request-give-submit");
    expect(await screen.findByText("Zoya Creative has it now")).toBeOnTheScreen();
    expect(await wrote(api)).toEqual([["POST", "give", { userId: ZOYA.id }]]);
  });

  it("puts right what it is called, its kind and what it is about", async () => {
    const api = queueApi([SONGS]);
    const patched = { ...SONGS, title: "Two more songs", topic: "money" as const, function: null };
    await renderWithApi(<TeamRequestScreen requestId={SONGS.id} />, (input, init) =>
      init?.method === "PATCH"
        ? api.fetch(input, init).then(() => ok(patched))
        : api.fetch(input, init),
    );
    await press("request-correct");
    await fireEvent.changeText(
      await screen.findByTestId("request-correct-title"),
      "Two more songs",
    );
    await press("request-about-money");
    await press("request-correct-submit");
    expect(await screen.findByText("It’s put right")).toBeOnTheScreen();
    expect(written(api).map(({ body }) => body)).toEqual([
      { title: "Two more songs", requestType: "change_request", topic: "money", functionId: null },
    ]);
  });

  it("keeps a note for the team", async () => {
    const api = await open(PARKING_TAKEN, {
      routes: {
        [`${pathOf(PARKING)}/notes`]: (init) =>
          init?.method === "POST" ? ok(NOTE) : ok({ items: [], nextCursor: null }),
      },
    });
    await press("request-to-team");
    expect(await screen.findByText(/No notes yet/)).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("A note for the team"), NOTE.body);
    await fireEvent.press(screen.getByRole("button", { name: "Keep the note" }));
    expect(await wrote(api)).toEqual([["POST", "notes", { body: NOTE.body }]]);
  });

  it("leaves a reader the page and the notes, with nothing to press", async () => {
    await open(readOnly(SONGS), { me: weddingsMe(["FA"]) });
    hasNone("request-answer", "request-give", "request-correct", "request-not-taken");
    hasNone("request-to-family");
    expect(screen.getByTestId("request-notes")).toBeOnTheScreen();
  });

  it("says who wrote it down, and how", async () => {
    await open({ ...PARKING_TAKEN, isWrittenByAmpm: true, isFromChat: true, writtenBy: ZOYA });
    expect(screen.getByText("From their message in the chat")).toBeOnTheScreen();
  });

  it("says it isn't here, and never why", async () => {
    const api = queueApi([]);
    await renderWithApi(<TeamRequestScreen requestId={PARKING.id} />, api.fetch);
    expect(await screen.findByText("This request isn’t here")).toBeOnTheScreen();
  });
});
