import { hotelStanding, type StandingFacts } from "./hotel-standing";
import {
  hotelStaffDetailViewFixture,
  mediaAssetFixture,
  roomCategoryViewFixture,
  verificationViewFixture,
} from "./hotels-admin.test-utils";

const NOW = new Date("2026-11-20T09:00:00.000Z");
const CHECKED = "2026-11-01T09:00:00.000Z";

const checked = { ...verificationViewFixture(), verifiedAt: CHECKED };
const old = { ...checked, status: "stale" as const, nextDueAt: "2026-11-14T09:00:00.000Z" };
/** A photo a client may see: its rights are cleared. */
const photo = mediaAssetFixture({ rightsStatus: "licensed", visibility: "client" });

function standing(facts: Partial<StandingFacts> = {}, hotel: Partial<StandingFacts["hotel"]> = {}) {
  const complete = hotelStaffDetailViewFixture({
    descriptionClient: "A palace on the lake.",
    rooms: [roomCategoryViewFixture()],
  });
  return hotelStanding(
    { hotel: { ...complete, ...hotel }, photos: [photo], rates: checked, ...facts },
    NOW,
  );
}

describe("how a hotel stands with its clients", () => {
  it("says there is nothing left to do, and how old its rates are", () => {
    expect(standing()).toEqual({
      title: "Everything’s filled in",
      text: "Clients see this hotel now. Rates were checked on 1 November.",
      missing: [],
      next: null,
    });
  });

  it("says its rates are old, since when, and leads to them", () => {
    const { title, text, next } = standing({ rates: old });
    expect(title).toBe("Its rates are old");
    expect(text).toMatch(/^Its rates turned old on 14 November\./);
    expect(next).toBe("rates");
  });

  it("says its rates were never checked, so clients see no price", () => {
    const { title, text, next } = standing({ rates: null });
    expect(title).toBe("Its rates aren’t checked yet");
    expect(text).toMatch(/no price until its rates are checked/);
    expect(next).toBe("rates");
  });

  it("says nothing of the rates while their checks are not known", () => {
    expect(standing({ rates: undefined }).text).toBe("Clients see this hotel now.");
  });

  it("puts what is missing before the age of its rates, and leads to where it is added", () => {
    const words = standing({ rates: old }, { descriptionClient: null });
    expect(words.title).toBe("Still to add");
    expect(words.missing.map(({ key }) => key)).toEqual(["description"]);
    expect(words.next).toBe("form");
    expect(standing({ photos: [] }).next).toBe("photos");
    // Rooms and venues are added on this very page.
    expect(standing({}, { rooms: [], venues: [] }).next).toBeNull();
  });

  it("asks for no photo of a reader who is shown none", () => {
    expect(standing({ photos: undefined }).missing).toEqual([]);
  });

  it("says a draft is unseen, with what it needs before it is switched on", () => {
    const bare = standing({ photos: [] }, { status: "draft" });
    expect(bare.title).toBe("Clients can’t see it yet");
    expect(bare.text).toBe("Before you switch it on, it needs:");
    expect(bare.missing).toHaveLength(1);
    const ready = standing({}, { status: "draft" });
    expect(ready.text).toMatch(/Switch it on under Who sees it/);
    expect(ready.text).toMatch(/Rates were checked on 1 November/);
    expect(ready.next).toBe("form");
  });

  it("says a hotel that was switched off is seen no more", () => {
    expect(standing({}, { status: "inactive" }).title).toBe("Clients don’t see it any more");
  });
});
