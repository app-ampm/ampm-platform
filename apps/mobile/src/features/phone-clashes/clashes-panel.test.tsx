import {
  indiaMoment,
  PHONE_CLASHES_AT_ONCE,
  type MeResponse,
  type PhoneChange,
  type PhoneClash,
} from "@ampm/core";

import { failure, ok } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { dayMe } from "../wedding-readiness/readiness.test-utils";
import {
  renderWithApi,
  WEDDING_ID,
  weddingFixture,
  weddingsApi,
  written,
} from "../weddings/weddings.test-utils";
import { ClashesPanel } from "./clashes-panel";
import { fullWords } from "./clashes.format";

/* AC-33.3 for whoever runs the wedding (D-415): what a phone sent that wasn't taken, until somebody has looked. */

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

const CLASHES = `/projects-admin/weddings/${WEDDING_ID}/phone-clashes`;
const id = (n: number) => `0192f1a0-0000-7000-8000-00000000000${n}`;
const happenedAt = indiaMoment("2027-02-13", "14:05").toISOString();
const by = { projectId: WEDDING_ID, recordId: id(9), happenedAt };

const clash = (n: number, change: object | null, extra: Partial<PhoneClash> = {}): PhoneClash => ({
  ...{ id: id(n), outcome: "clashed", madeBy: { id: id(8), name: "Hanna Roy" } },
  ...{ happenedAt, heardAt: happenedAt, of: "Entry of the couple", stands: "skipped" },
  change: change && ({ ...by, id: id(n), ...change } as PhoneChange),
  message: "Somebody else changed this before AMPM heard of yours, so theirs stands.",
  ...extra,
});
const ENTRY = clash(1, {
  ...{ kind: "cue_move", seen: "pending", body: { status: "done", skipReason: null } },
});
const GIVEN = clash(
  2,
  {
    ...{ kind: "incident_give", seen: null },
    body: { holder: { name: "The hotel", phone: null }, nextCheckAt: null },
  },
  { of: "The lights went out", stands: "Kabir Anand" },
);
const NOTE = clash(
  3,
  { kind: "incident_note", body: { text: "The fuse is on order" } },
  { of: null, outcome: "refused", stands: null, message: "This incident isn’t there any more." },
);

const open = (clashes: readonly PhoneClash[], me: MeResponse = dayMe("PM")) => {
  let left = [...clashes];
  const api = weddingsApi(me, {
    [CLASHES]: () => ok({ clashes: left }),
    [`${CLASHES}/${id(1)}/looked`]: () => {
      left = left.filter((each) => each.id !== id(1));
      return ok({ clashes: left });
    },
    [`${CLASHES}/${id(2)}/looked`]: () => failure("forbidden", 403, "You can’t do that."),
  });
  return renderWithApi(<ClashesPanel wedding={weddingFixture()} />, api.fetch).then(() => api);
};

beforeEach(() => {
  setToday("2027-02-13T15:30:00.000Z");
  mockPush.mockClear();
});

describe("updates from phones that weren't taken", () => {
  it("say what was done, by whom and when, and why it doesn't stand, with the way there", async () => {
    await open([ENTRY, GIVEN, NOTE]);
    expect(await screen.findByText("Three updates from phones weren’t taken")).toBeOnTheScreen();
    const entry = within(screen.getByTestId(`clash-${ENTRY.id}`));
    expect(entry.getByText("Finished by Hanna Roy, 14:05")).toBeOnTheScreen();
    const faster = "Somebody else was faster, and theirs stands.";
    expect(entry.getByText(`${faster} It was already skipped.`)).toBeOnTheScreen();
    expect(screen.getByText(`${faster} Kabir Anand had it by then.`)).toBeOnTheScreen();
    const note = within(screen.getByTestId(`clash-${NOTE.id}`));
    expect(note.getByText("An incident")).toBeOnTheScreen();
    expect(note.getByText("“The fuse is on order”")).toBeOnTheScreen();
    expect(note.getByText("This incident isn’t there any more.")).toBeOnTheScreen();
    await fireEvent.press(entry.getByTestId("clash-open"));
    expect(mockPush).toHaveBeenCalledWith(
      expect.objectContaining({ params: { projectId: WEDDING_ID } }),
    );
  });

  it("say when the moment was by then, where two moved the times at once (D-420)", async () => {
    const seen = "2027-02-13T14:30:00.000Z";
    const body = { functionId: id(7), minutes: 5 };
    const stands = "2027-02-13T14:35:00.000Z";
    await open([clash(4, { kind: "cues_shift", seen, body }, { stands })]);
    expect(await screen.findByText("Moved 5 minutes later by Hanna Roy, 14:05")).toBeOnTheScreen();
    expect(screen.getByText(/It was at 20:05 by then\.$/)).toBeOnTheScreen();
  });

  it("says that somebody had gone by then, with the way to the roster", async () => {
    const body = { status: "off_duty" };
    await open([
      clash(5, { kind: "shift_move", seen: "on_duty", body }, { stands: "cancelled", of: "Zoya" }),
    ]);
    expect(await screen.findByText("Gone by Hanna Roy, 14:05")).toBeOnTheScreen();
    expect(screen.getByText(/It was already taken off\.$/)).toBeOnTheScreen();
  });

  it("go once somebody has looked", async () => {
    const api = await open([ENTRY]);
    expect(await screen.findByText("One update from a phone wasn’t taken")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("clash-looked"));
    await waitFor(() => expect(screen.queryByTestId("phone-clashes")).toBeNull());
    expect(written(api)).toHaveLength(1);
  });

  it("say that there may be more where the list is full", async () => {
    const full = "These are the last 100. If there are more, they come up as you look at these.";
    expect(fullWords(PHONE_CLASHES_AT_ONCE - 1)).toBeNull();
    await open(
      Array.from({ length: PHONE_CLASHES_AT_ONCE }, (_, n) => ({
        ...NOTE,
        id: `0192f1a0-0000-7000-8000-${String(n).padStart(12, "0")}`,
      })),
    );
    expect(await screen.findByText(full)).toBeOnTheScreen();
  });

  it("stay where AMPM refuses, and say why", async () => {
    await open([GIVEN]);
    await fireEvent.press(await screen.findByTestId("clash-looked"));
    expect((await screen.findAllByText("You can’t do that.")).length).toBeGreaterThan(0);
    expect(screen.getByTestId("phone-clashes")).toBeOnTheScreen();
  });

  it("aren't asked for by somebody who doesn't run the wedding", async () => {
    const api = await open([ENTRY], dayMe("HL"));
    await waitFor(() => expect(api.sent).not.toHaveLength(0));
    expect(screen.queryByTestId("phone-clashes")).toBeNull();
    expect(JSON.stringify(api.sent)).not.toContain("phone-clashes");
  });
});
