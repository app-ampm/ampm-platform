import {
  blankGuest,
  checkGuest,
  draftFromGuest,
  faultsByPath,
  guestChanges,
  guestRequest,
} from "./guest-form";
import { guestFilterCount, guestsMatchingOf, NO_GUEST_FILTERS } from "./guest-filters";
import { askedWords, foodWords, guestRowSummary, householdLine } from "./guests.format";
import { householdFixture, rohanListed } from "./guests.test-utils";
import {
  checkHousehold,
  draftFromHousehold,
  householdBody,
  householdChanges,
  nameFromPeople,
} from "./household-form";

const [rohan, , ved] = householdFixture().guests;

describe("one person's form", () => {
  it("sends the whole of a new person, with only a child's age", () => {
    const child = { ...blankGuest("0"), firstName: " Tara ", ageBand: "child", age: "11" } as const;
    expect(guestRequest(child)).toMatchObject({ firstName: "Tara", lastName: null, age: 11 });
    expect(guestRequest({ ...child, ageBand: "adult" }).age).toBeNull();
  });

  it("sends only what changed, and an age beside its band", () => {
    const opened = draftFromGuest(ved!);
    expect(guestChanges(opened, opened)).toEqual({});
    expect(guestChanges({ ...opened, city: "Pune" }, opened)).toEqual({ city: "Pune" });
    // An adult has no age, so the child's goes with the change of band.
    expect(guestChanges({ ...opened, ageBand: "adult" }, opened)).toEqual({
      ageBand: "adult",
      age: null,
    });
  });

  it("says plainly what is wrong", () => {
    expect(checkGuest(blankGuest("0"))).toEqual({ firstName: "Give their first name" });
    const old = { ...blankGuest("0"), firstName: "Tara", ageBand: "child", age: "40" } as const;
    expect(checkGuest(old)).toEqual({ age: "A child’s age in years, 1 to 17" });
    expect(checkGuest({ ...draftFromGuest(rohan!), age: "" })).toEqual({});
    expect(faultsByPath([{ path: ["guests", 1, "phone"], message: "No" }])).toEqual({
      "guests.1.phone": "No",
    });
  });
});

describe("a household's form", () => {
  const named = {
    ...draftFromHousehold(null),
    side: "bride",
    people: [{ ...blankGuest("0"), firstName: "Ira" }],
  } as const;

  it("is called after its main contact unless it is named", () => {
    expect(nameFromPeople(named)).toBe("Ira");
    expect(householdBody(named)?.name).toBe("Ira");
    expect(householdBody({ ...named, name: "The Boses" })?.name).toBe("The Boses");
  });

  it("is not sent without a side or anybody's name", () => {
    expect(householdBody({ ...named, side: null })).toBeNull();
    expect(checkHousehold(draftFromHousehold(null), true)).toEqual({
      "guests.0.firstName": "Give their first name",
      side: "Choose whose side they are on",
    });
  });

  it("sends only what changed of one on the list", () => {
    const opened = draftFromHousehold(householdFixture());
    expect(householdChanges({ ...opened, tier: "none", allowance: "0" }, opened)).toEqual({
      tier: null,
      maxAdditionalGuests: 0,
    });
    // A yes to WhatsApp is written down by itself, and never sent when nobody touched it.
    expect(householdChanges({ ...opened, takesWhatsapp: true }, opened)).toEqual({
      takesWhatsapp: true,
    });
    expect(checkHousehold(opened, false)).toEqual({});
  });
});

describe("words and filters", () => {
  it("reads a row aloud whole", () => {
    expect(guestRowSummary(rohanListed, "Ananya & Kabir")).toBe(
      "Rohan Kapoor. Kapoor, 3 people. Groom’s side. Ananya & Kabir. Veg. Asked to: Haldi, Sangeet",
    );
    expect(householdLine({ ...rohanListed.household, guests: 1 })).toBe("Kapoor, 1 person");
    expect(askedWords([])).toBe("No functions yet");
    expect(foodWords({ dietaryPreference: null, ageBand: "infant", age: null })).toBe("Infant");
  });

  it("asks the server only for the filters that are on", () => {
    expect(guestsMatchingOf(NO_GUEST_FILTERS, "")).toEqual({});
    const some = { ...NO_GUEST_FILTERS, food: "jain", tier: "Family" } as const;
    expect(guestFilterCount(some)).toBe(2);
    expect(guestsMatchingOf(some, "iyer")).toEqual({
      dietaryPreference: "jain",
      tier: "Family",
      search: "iyer",
    });
  });
});
