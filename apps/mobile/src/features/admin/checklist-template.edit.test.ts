import {
  beforeWords,
  draftFromItem,
  itemFromDraft,
  templateDetail,
  templateErrors,
} from "./checklist-template.edit";

const PERMIT = {
  title: "Fire permit",
  isRequired: true,
  ownerName: "Hotel",
  minutesBefore: 2880,
} as const;

describe("AMPM's checks before a function, as they are written (D-404)", () => {
  it("says how long before in the biggest unit that says it whole", () => {
    expect([2880, 1440, 180, 90, 1, 0, null].map(beforeWords)).toEqual([
      "2 days before",
      "1 day before",
      "3 hours before",
      "90 minutes before",
      "1 minute before",
      "at the start",
      "no set time",
    ]);
    expect(templateDetail(PERMIT)).toBe("2 days before. Hotel");
    expect(templateDetail({ ...PERMIT, ownerName: null, isRequired: false })).toBe(
      "2 days before. Not a must",
    );
  });

  it("gives back what it opened on, and takes an hour for sixty minutes", () => {
    for (const minutesBefore of [2880, 90, 0, null]) {
      const item = { ...PERMIT, minutesBefore };
      expect(itemFromDraft(draftFromItem(item))).toEqual(item);
    }
    const hour = { ...draftFromItem(PERMIT), count: "1", unit: "hours", ownerName: "  " } as const;
    expect(itemFromDraft(hour)).toMatchObject({ minutesBefore: 60, ownerName: null });
  });

  it("asks for a name of its own and a number in reach", () => {
    const draft = draftFromItem(null);
    expect(templateErrors(draft, [])).toEqual({ title: "Say what is checked", count: undefined });
    const twin = { ...draft, title: "fire PERMIT" };
    expect(templateErrors(twin, ["Fire permit"]).title).toBe("It is on the list already");
    for (const count of ["", "1.5", "181"]) {
      expect(templateErrors({ ...twin, count }, []).count).toBeDefined();
    }
    expect(templateErrors({ ...twin, count: "", unit: "none" }, []).count).toBeUndefined();
  });
});
