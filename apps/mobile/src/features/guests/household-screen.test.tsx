import { Text } from "react-native";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { renderPages } from "../../test/router";
import {
  AUNT_ID,
  failure,
  guestsApi,
  guestsMe,
  HALDI_ID,
  householdFixture,
  HOUSEHOLDS,
  KAPOOR,
  KAPOOR_ID,
  MEERA_ID,
  ok,
  ROHAN_ID,
  SANGEET_ID,
  TODAY,
  VED_ID,
  WEDDING,
  WEDDING_ID,
  written,
  type WeddingsApi,
} from "./guests.test-utils";
import { HouseholdScreen } from "./household-screen";

const PAGES = {
  "guests/index": () => <Text>The guests</Text>,
  "guests/[projectId]/[householdId]/index": () => (
    <HouseholdScreen projectId={WEDDING_ID} householdId={KAPOOR_ID} />
  ),
  "guests/[projectId]/[householdId]/edit": () => <Text>The form</Text>,
};

const open = (api: WeddingsApi) =>
  renderPages(PAGES, { initialUrl: `/guests/${WEDDING_ID}/${KAPOOR_ID}`, fetchImpl: api.fetch });
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const person = async (id: string) => within(await screen.findByTestId(`person-${id}`));

beforeEach(() => setToday(TODAY));

describe("the household (TW-51)", () => {
  it("says who is invited, who AMPM writes to and how they are asked", async () => {
    const app = await open(guestsApi(guestsMe(["RG"])));
    expect(await screen.findByRole("header", { name: "Kapoor" })).toBeOnTheScreen();
    expect(screen.getByText("Groom’s side, Family, 3 people")).toBeOnTheScreen();
    const rohan = await person(ROHAN_ID);
    expect(rohan.getByText("Main contact, Groom’s cousin")).toBeOnTheScreen();
    expect((await person(VED_ID)).getByText("Child, 8")).toBeOnTheScreen();
    const contact = within(screen.getByTestId("household-contact"));
    for (const words of ["Hindi", "Neelam Sharma", "2 people", "Written down by us"]) {
      expect(contact.getByText(words)).toBeOnTheScreen();
    }
    await press("household-edit-link");
    expect(app.getPathname()).toBe(`/guests/${WEDDING_ID}/${KAPOOR_ID}/edit`);
  });

  it("asks one person to a function with a press, and takes them off it with another", async () => {
    const api = guestsApi(guestsMe(["RG"]));
    await open(api);
    await press("people-asking");
    const sangeet = await screen.findByTestId(`asks-${MEERA_ID}-${SANGEET_ID}`);
    expect(sangeet).not.toBeSelected();
    await fireEvent.press(sangeet);
    await waitFor(() => expect(written(api)).toHaveLength(1));
    await press(`asks-${ROHAN_ID}-${HALDI_ID}`);
    await waitFor(() => expect(written(api)).toHaveLength(2));
    expect(written(api).map(({ path, body }) => ({ path, body }))).toEqual([
      {
        path: `${WEDDING}/guests/functions`,
        body: { guestIds: [MEERA_ID], invite: [SANGEET_ID] },
      },
      {
        path: `${WEDDING}/guests/functions`,
        body: { guestIds: [ROHAN_ID], takeOff: [HALDI_ID] },
      },
    ]);
  });

  it("puts a function back when the server refuses it", async () => {
    const refusal = "This function is no longer on the wedding.";
    await open(
      guestsApi(guestsMe(["RG"]), {
        [`${WEDDING}/guests/functions`]: () => failure("not_found", 404, refusal),
      }),
    );
    await press("people-asking");
    await press(`asks-${MEERA_ID}-${SANGEET_ID}`);
    expect(await screen.findByText(refusal)).toBeOnTheScreen();
    expect(screen.getByTestId(`asks-${MEERA_ID}-${SANGEET_ID}`)).not.toBeSelected();
  });
});

describe("its people", () => {
  it("adds one, asked to functions from the start", async () => {
    const api = guestsApi(guestsMe(["RG"]));
    await open(api);
    await press("person-add");
    await press("guest-save");
    expect(await screen.findByText("Give their first name")).toBeOnTheScreen();
    await type("guest-firstName", " Tara ");
    await fireEvent.press(await screen.findByText("Child"));
    await type("guest-age", "11");
    await press(`guest-ask-${SANGEET_ID}`);
    await press("guest-save");
    expect(await screen.findByText("Tara is on the list")).toBeOnTheScreen();
    expect(written(api)).toEqual([
      expect.objectContaining({
        method: "POST",
        path: `${KAPOOR}/guests`,
        body: expect.objectContaining({
          firstName: "Tara",
          lastName: null,
          ageBand: "child",
          age: 11,
          dietaryPreference: null,
          functionIds: [SANGEET_ID],
        }),
      }),
    ]);
  });

  it("sends only what changed of one, and shows a refusal at its field", async () => {
    const api = guestsApi(guestsMe(["HL"]));
    await open(api);
    await press(`person-${MEERA_ID}-change`);
    await type("guest-phone", "12");
    await press("guest-save");
    expect(await screen.findByText(/^Enter a full phone number/)).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    await type("guest-phone", "+91 98765 43210");
    await press("guest-save");
    expect(await screen.findByText("Meera Kapoor is saved")).toBeOnTheScreen();
    expect(written(api)).toEqual([
      expect.objectContaining({
        method: "PATCH",
        path: `${WEDDING}/guests/${MEERA_ID}`,
        body: { phone: "+91 98765 43210" },
      }),
    ]);
  });

  it("makes another the main contact, or takes them off the list once asked twice", async () => {
    const api = guestsApi(guestsMe(["RG"]));
    await open(api);
    await press(`person-${MEERA_ID}-change`);
    await press("guest-make-main");
    expect(await screen.findByText("AMPM writes to Meera Kapoor now")).toBeOnTheScreen();
    await press(`person-${MEERA_ID}-change`);
    await press("guest-remove");
    expect(await screen.findByText("Take Meera Kapoor off the list?")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Take them off"));
    expect(await screen.findByText("Meera Kapoor is off the list")).toBeOnTheScreen();
    expect(written(api).map(({ method, body }) => [method, body])).toEqual([
      ["PATCH", { isPrimary: true }],
      ["DELETE", undefined],
    ]);
  });

  it("keeps the main contact until another is chosen", async () => {
    await open(guestsApi(guestsMe(["RG"])));
    await press(`person-${ROHAN_ID}-change`);
    expect(await screen.findByText(/^This is the main contact\./)).toBeOnTheScreen();
    expect(screen.queryByTestId("guest-remove")).toBeNull();
  });
});

describe("what few people read", () => {
  it("shows and changes what somebody is allergic to (AC-10.7)", async () => {
    const api = guestsApi(guestsMe(["RG"]));
    await open(api);
    expect(await screen.findByText("Allergic to Peanuts")).toBeOnTheScreen();
    await press(`needs-${MEERA_ID}`);
    await type("needs-access", "No stairs");
    await press("needs-save");
    expect(await screen.findByText("Saved")).toBeOnTheScreen();
    expect(written(api)).toEqual([
      expect.objectContaining({
        path: `${WEDDING}/guests/${MEERA_ID}/needs`,
        body: {
          allergiesText: "Peanuts",
          accessibilityNeeds: "No stairs",
          was: { allergiesText: "Peanuts", accessibilityNeeds: null },
        },
      }),
    ]);
  });

  it("keeps the team's notes on the household and on its people", async () => {
    const api = guestsApi(guestsMe(["RG"]));
    await open(api);
    expect(await screen.findByText("Seat them near the family.")).toBeOnTheScreen();
    expect(screen.getByText("Meera Kapoor: Rings after six.")).toBeOnTheScreen();
    await press("household-note-about");
    await press(`household-note-about-option-${MEERA_ID}`);
    await press("household-note-write");
    const note = await screen.findByLabelText("What the team should know");
    expect(note.props.value).toBe("Rings after six.");
    await fireEvent.changeText(note, "Rings after eight.");
    await fireEvent.press(await screen.findByText("Save note"));
    expect(await screen.findByText("The note is saved")).toBeOnTheScreen();
    expect(written(api)).toEqual([
      expect.objectContaining({
        path: `${WEDDING}/guests/${MEERA_ID}/notes`,
        body: { internalNotes: "Rings after eight." },
      }),
    ]);
  });
});

describe("for each role", () => {
  it("lets Hospitality correct people and read replies, adding and asking nobody", async () => {
    await open(guestsApi(guestsMe(["HL"])));
    expect(await screen.findByTestId(`person-${ROHAN_ID}-change`)).toBeOnTheScreen();
    for (const testID of ["person-add", "reply-write", "household-replies"]) {
      expect(screen.queryByTestId(testID)).toBeNull();
    }
  });

  it("asks for no private part of somebody who may not read it", async () => {
    const custom = guestsMe([], {
      customCapabilities: [
        "guests.family_groups_guests_standard.read:assigned",
        "projects.wedding_projects.read:assigned",
      ],
    });
    const api = guestsApi(custom);
    await open(api);
    await screen.findByTestId("household-people");
    for (const testID of ["household-needs", "household-notes", "household-edit-link"]) {
      expect(screen.queryByTestId(testID)).toBeNull();
    }
    expect(api.sent.filter(({ path }) => /needs|notes|options|replies/.test(path))).toEqual([]);
  });
});

describe("its other states", () => {
  it("says when it isn't there, with the way back", async () => {
    const app = await open(
      guestsApi(guestsMe(["RG"]), { [KAPOOR]: () => failure("not_found", 404) }),
    );
    expect(await screen.findByText("This household isn’t here")).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText("Back to the guests"));
    await waitFor(() => expect(app.getPathname()).toBe("/guests"));
  });

  it("is not there while the guest list is off", async () => {
    await open(guestsApi(guestsMe(["RG"], { features: ["weddings"] })));
    expect(await screen.findByTestId("guests-off")).toBeOnTheScreen();
  });

  it("has nobody to choose between in a household of one, and no need to name a host", async () => {
    const one = householdFixture({ invitedBy: null, maxAdditionalGuests: 0 });
    const api = guestsApi(guestsMe(["RG"]), {
      [KAPOOR]: () => ok({ ...one, guests: one.guests.slice(0, 1) }),
      [`${KAPOOR}/notes`]: () => ok({ internalNotes: null, guests: [] }),
      [`${HOUSEHOLDS}/options`]: () =>
        ok({ tiers: [], invitedBy: [{ id: AUNT_ID, name: "Neelam Sharma" }], functions: [] }),
    });
    await open(api);
    expect(await screen.findByText("No notes yet.")).toBeOnTheScreen();
    expect(screen.queryByTestId("household-note-about")).toBeNull();
    // Without a function on the wedding there is nothing to press, only what they were asked to.
    expect(screen.queryByTestId("people-asking")).toBeNull();
    const table = within(screen.getByTestId("household-people"));
    for (const name of ["Haldi", "Sangeet"]) expect(table.getByText(name)).toBeOnTheScreen();
  });
});
