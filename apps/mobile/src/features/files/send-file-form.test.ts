import type { PickedFile } from "@ampm/ui";

import { checkFileDraft, draftOfFile, withFile } from "./send-file-form";

const picked = (name: string): PickedFile => ({
  file: new Blob(["%PDF-1.4"]),
  mimeType: "application/pdf",
  sizeBytes: 8,
  name,
});
const EXCEL = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const EMPTY = draftOfFile<"contract" | "guest_list">(null);

describe("a file on its way to a wedding (D-339)", () => {
  it.each([
    ["welcome-dinner_menu.pdf", "Welcome dinner menu"],
    ["Pre-wedding shoot_v2.pdf", "Pre-wedding shoot v2"],
    ["INV-014.pdf", "INV-014"],
  ])("is called what %s says, in words", (name, title) => {
    expect(withFile(EMPTY, picked(name)).title).toBe(title);
  });

  it("keeps the name somebody typed, and the one of the file it follows", () => {
    expect(withFile({ ...EMPTY, title: "Our list" }, picked("x.pdf")).title).toBe("Our list");
    const next = draftOfFile({ type: "contract", title: "Hotel contract" });
    expect(next).toMatchObject({ type: "contract", title: "Hotel contract" });
    expect(withFile(next, picked("signed.pdf")).title).toBe("Hotel contract");
  });

  it("is told what is missing only once it is sent, and what is wrong with the file at once", () => {
    const nothing = { type: undefined, file: undefined, title: undefined };
    expect(checkFileDraft(EMPTY, false)).toEqual(nothing);
    expect(checkFileDraft(EMPTY, true)).toEqual({
      type: "Choose what it is",
      file: "Choose a file",
      title: "Give it a name",
    });
    const sheet = { ...picked("guests.xlsx"), mimeType: EXCEL };
    const draft = { ...EMPTY, type: "contract", title: "Guests", file: sheet } as const;
    expect(checkFileDraft(draft, false).file).toMatch(/^Choose a PDF/);
    expect(checkFileDraft({ ...draft, file: picked("a.pdf") }, true)).toEqual(nothing);
    const refused = { ...draft, file: picked("a.pdf"), refusal: "This file can’t be read" };
    expect(checkFileDraft(refused, false).file).toBe("This file can’t be read");
  });
});
