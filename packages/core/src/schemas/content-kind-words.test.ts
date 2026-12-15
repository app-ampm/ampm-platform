import { describe, expect, it } from "vitest";

import {
  capSizeText,
  chosenFileKind,
  CONTENT_KIND_FAMILY,
  contentKindAccept,
  contentKindExtensions,
  contentKindFamilies,
  fileSizeText,
  spokenList,
} from "./content-kind-words.js";
import { contentKind } from "./content-kinds.js";

const MIB = 1024 * 1024;

describe("content kind words (D-187 §2, D-197)", () => {
  it("names every kind by its family", () => {
    expect(Object.keys(CONTENT_KIND_FAMILY).sort()).toEqual([...contentKind.options].sort());
    expect(contentKindFamilies(["pdf", "pptx", "ppsx", "ppt"])).toEqual(["PDF", "PowerPoint"]);
  });

  it("says a list as a sentence", () => {
    expect(spokenList(["PDF"])).toBe("PDF");
    expect(spokenList(["PDF", "JPEG", "PNG"])).toBe("PDF, JPEG or PNG");
    expect(spokenList([])).toBe("");
  });

  it("offers a picker each kind's media type and extensions", () => {
    expect(contentKindExtensions("jpeg")).toEqual(["jpg", "jpeg"]);
    expect(contentKindAccept(["pdf", "jpeg"])).toBe("application/pdf,.pdf,image/jpeg,.jpg,.jpeg");
  });

  it("guesses a chosen file's kind by its type, else its extension", () => {
    expect(chosenFileKind({ name: "x.bin", mimeType: "application/pdf" })).toBe("pdf");
    expect(chosenFileKind({ name: "menu.XLSX", mimeType: "" })).toBe("xlsx");
    expect(chosenFileKind({ name: "photo.jpeg", mimeType: "" })).toBe("jpeg");
    expect(chosenFileKind({ name: "notes.docx", mimeType: "" })).toBeNull();
    expect(chosenFileKind({ name: "README", mimeType: "" })).toBeNull();
  });

  it("words sizes and caps", () => {
    expect(fileSizeText(1)).toBe("1 byte");
    expect(fileSizeText(512)).toBe("512 bytes");
    expect(fileSizeText(839_680)).toBe("820 KB");
    expect(fileSizeText(2_516_582)).toBe("2.4 MB");
    expect(capSizeText(25 * MIB)).toBe("25 MB");
  });
});
