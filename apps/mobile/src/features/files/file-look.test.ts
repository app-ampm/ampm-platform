import { chosenFileProblem, fileIcon, kindAndSize } from "./file-look";

const EXCEL = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

describe("how a wedding's file looks (D-339)", () => {
  it("has a drawing by what it is, and by the record a price or a bill is on", () => {
    expect(fileIcon({ source: "wedding", type: "menu" })).toBe("utensils");
    expect(fileIcon({ source: "contract", type: "contract" })).toBe("file");
    expect(fileIcon({ source: "vendor_proposal", type: "other" })).toBe("rupee");
    expect(fileIcon({ source: "bill", type: "other" })).toBe("receipt");
    expect(fileIcon({ source: "wedding", type: "other" })).toBe("paperclip");
  });

  it("says its kind and its size, and only the kind while nobody has measured it", () => {
    expect(kindAndSize({ mimeType: "application/pdf", sizeBytes: 1_258_291 })).toBe("PDF, 1.2 MB");
    expect(kindAndSize({ mimeType: "application/pdf", sizeBytes: null })).toBe("PDF");
  });
});

describe("a file somebody chose", () => {
  const paper = { name: "a.pdf", mimeType: "application/pdf", sizeBytes: 1_000 };

  it("may be one its type takes, up to its size", () => {
    expect(chosenFileProblem("contract", paper)).toBeNull();
    expect(chosenFileProblem("contract", { ...paper, sizeBytes: 90 * 1024 * 1024 })).toMatch(
      /^This PDF file is over the \d+ MB limit$/,
    );
  });

  it("is refused by name when it is of another kind", () => {
    const sheet = { name: "a.xlsx", mimeType: EXCEL, sizeBytes: 10 };
    expect(chosenFileProblem("contract", sheet)).toMatch(/^Choose a PDF, JPEG or PNG file$/);
    expect(chosenFileProblem("guest_list", sheet)).toBeNull();
    // One the app can't tell is left to the server, which looks inside it.
    const unknown = { name: "scan", mimeType: "", sizeBytes: 10 };
    expect(chosenFileProblem("contract", unknown)).toBeNull();
  });
});
