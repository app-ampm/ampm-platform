import { describe, expect, it } from "vitest";

import { placesToChange, type StoredPlace } from "./guest-places.js";

const place = (guestId: string, functionId: string, isInvited = true): StoredPlace => ({
  id: `${guestId}-${functionId}`,
  guestId,
  functionId,
  isInvited,
});

describe("placesToChange", () => {
  it("makes a place for whoever has none, and changes nothing for whoever is asked already", () => {
    const wanted = { invite: ["sangeet", "sangeet"], takeOff: [] };
    const changes = placesToChange(["asha", "dev"], wanted, [place("dev", "sangeet")]);
    expect(changes.added).toEqual([{ guestId: "asha", functionId: "sangeet" }]);
    expect([...changes.back, ...changes.off]).toEqual([]);
    expect([...changes.byGuest]).toEqual([["asha", { askedTo: ["sangeet"], takenOff: [] }]]);
  });

  it("gives whoever is asked back the place they had", () => {
    const changes = placesToChange(["asha"], { invite: ["haldi"], takeOff: [] }, [
      place("asha", "haldi", false),
    ]);
    expect(changes).toMatchObject({ added: [], back: ["asha-haldi"], off: [] });
  });

  it("takes off only whoever is on the list", () => {
    const stored = [place("asha", "haldi"), place("dev", "haldi", false)];
    const changes = placesToChange(
      ["asha", "dev", "uma"],
      { invite: [], takeOff: ["haldi"] },
      stored,
    );
    expect(changes).toMatchObject({ added: [], back: [], off: ["asha-haldi"] });
    expect([...changes.byGuest.keys()]).toEqual(["asha"]);
  });
});
