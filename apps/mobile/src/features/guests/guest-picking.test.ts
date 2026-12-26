import { guestRowLabel } from "./guest-picking";
import { rohanListed } from "./guests.test-utils";

const nobodyElse = { picking: undefined, weddingOf: undefined };

describe("a guest's row, read aloud", () => {
  it("says where their reply stands, as the row shows it (gate G3)", () => {
    const invitedTo = (rohanListed.invitedTo ?? []).map((one) => ({
      ...one,
      status: "attending" as const,
    }));
    expect(guestRowLabel({ ...rohanListed, invitedTo }, nobodyElse)).toBe(
      "Rohan Kapoor. Kapoor, 3 people. Groom’s side. Veg. Asked to: Haldi, Sangeet. Reply: Coming",
    );
  });

  it("says nothing of a reply to whoever may not read one", () => {
    const { invitedTo: _hidden, ...listed } = rohanListed;
    expect(guestRowLabel(listed, nobodyElse)).toBe(
      "Rohan Kapoor. Kapoor, 3 people. Groom’s side. Veg",
    );
  });

  it("says first what a press does while guests are being picked", () => {
    const picking = { picked: [rohanListed.id], onToggle: () => undefined };
    expect(guestRowLabel(rohanListed, { ...nobodyElse, picking })).toMatch(
      /^Picked\. Rohan Kapoor\./,
    );
  });
});
