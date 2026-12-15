// @vitest-environment jsdom
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { buttonNamed, byId, mount, press, type Mounted } from "./dom.test-utils";
import type { FileItemView } from "./file-item";
import { FileSlotField, type FileSlotFieldProps } from "./file-slot-field";
import { ReadOnlyFields } from "./read-only";

/* An upload field (D-197): its files with their states, the chooser, its cap and read-only. */

const kept: FileItemView = {
  key: "f1",
  name: "fact-sheet.pdf",
  detail: "1.2 MB · PDF",
  state: "kept",
  stateText: "Kept",
  actions: [{ key: "remove", text: "Remove", label: "Remove fact-sheet.pdf", onPress: vi.fn() }],
};

const sending: FileItemView = {
  key: "f2",
  name: "capacity.pptx",
  detail: "8 MB · PowerPoint",
  state: "sending",
  stateText: "Sending 40%",
  progress: 0.4,
  actions: [],
};

const refused: FileItemView = {
  key: "f3",
  name: "menu.docx",
  detail: "40 KB",
  state: "refused",
  stateText: "Not accepted",
  message: "Word files are not accepted: save it as a PDF and upload that.",
  actions: [],
};

const props = (overrides: Partial<FileSlotFieldProps> = {}): FileSlotFieldProps => ({
  id: "hf-fact-sheet",
  legend: "Property fact sheet",
  help: "PDF or PowerPoint; up to 2 files",
  items: [],
  accept: ".pdf,.pptx",
  multiple: true,
  chooseText: "Choose files",
  canAdd: true,
  capText: "This field holds 2 files.",
  emptyText: "No files yet.",
  onChoose: vi.fn(),
  ...overrides,
});

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
});

describe("FileSlotField", () => {
  it("names the field by its legend and says what it takes, with nothing chosen yet", async () => {
    mounted = await mount(<FileSlotField {...props()} />);
    const { host } = mounted;
    expect(host.querySelector("legend")?.textContent).toBe("Property fact sheet");
    expect(host.textContent).toContain("No files yet.");
    const choose = byId("hf-fact-sheet-choose");
    expect(choose.getAttribute("aria-describedby")).toBe("hf-fact-sheet-help");
    expect(choose.getAttribute("aria-label")).toBe("Choose files: Property fact sheet");
  });

  it("hands the files chosen to the page, and empties the picker for the next choice", async () => {
    const onChoose = vi.fn();
    mounted = await mount(<FileSlotField {...props({ onChoose })} />);
    const input = mounted.host.querySelector<HTMLInputElement>("input[type=file]");
    if (input === null) throw new Error("No file input");
    expect(input.accept).toBe(".pdf,.pptx");
    expect(input.multiple).toBe(true);
    const file = new File(["%PDF-1.7"], "sheet.pdf", { type: "application/pdf" });
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    await act(async () => input.dispatchEvent(new Event("change", { bubbles: true })));
    expect(onChoose).toHaveBeenCalledWith([file]);
    expect(input.value).toBe("");
  });

  it("shows each file's state as a word, a bar while it is sent and a refusal's reason", async () => {
    mounted = await mount(<FileSlotField {...props({ items: [kept, sending, refused] })} />);
    const { host } = mounted;
    expect(host.querySelectorAll("li")).toHaveLength(3);
    expect(host.textContent).toContain("Kept");
    const bar = host.querySelector("[role=progressbar]");
    expect(bar?.getAttribute("aria-valuenow")).toBe("40");
    expect(bar?.getAttribute("aria-label")).toBe("Sending 40%");
    expect(host.textContent).toContain("Word files are not accepted");
    expect(host.textContent).not.toContain("No files yet.");
  });

  it("runs a file's press, named after the file", async () => {
    mounted = await mount(<FileSlotField {...props({ items: [kept] })} />);
    const remove = buttonNamed(mounted.host, "Remove");
    expect(remove.getAttribute("aria-label")).toBe("Remove fact-sheet.pdf");
    await press(remove);
    const [action] = kept.actions;
    expect(action && "onPress" in action ? action.onPress : null).toHaveBeenCalledOnce();
  });

  it("gives the chooser way to the cap's words once the field is full", async () => {
    mounted = await mount(<FileSlotField {...props({ items: [kept], canAdd: false })} />);
    expect(document.getElementById("hf-fact-sheet-choose")).toBeNull();
    expect(mounted.host.textContent).toContain("This field holds 2 files.");
  });

  it("lists the files only while read-only: no chooser, no presses", async () => {
    mounted = await mount(
      <ReadOnlyFields isReadOnly>
        <FileSlotField {...props({ items: [kept] })} />
      </ReadOnlyFields>,
    );
    expect(document.getElementById("hf-fact-sheet-choose")).toBeNull();
    expect(mounted.host.querySelectorAll("button")).toHaveLength(0);
    expect(mounted.host.textContent).toContain("fact-sheet.pdf");
  });

  it("shows a photo's picture with its caption as its words, and the caption's field", async () => {
    const onChange = vi.fn();
    const photo: FileItemView = {
      ...kept,
      thumbnailUrl: "https://api.test/media/blob?sig=1",
      caption: {
        id: "cap-f1",
        label: "Caption",
        value: "Lobby",
        onChange,
        onBlur: vi.fn(),
        maxLength: 255,
      },
    };
    mounted = await mount(<FileSlotField {...props({ items: [photo], look: "photos" })} />);
    expect(mounted.host.querySelector("img")?.getAttribute("alt")).toBe("Lobby");
    const caption = byId("cap-f1");
    expect(caption).toBeInstanceOf(HTMLInputElement);
    expect(mounted.host.querySelector("ul")?.className).toContain("md:grid-cols-2");
  });

  it("says the page's announcement politely, and a choice's refusal in gold on the chooser", async () => {
    mounted = await mount(
      <FileSlotField
        {...props({ announcement: "menu.pdf kept", error: "Choose at most 2 files." })}
      />,
    );
    expect(mounted.host.querySelector("[aria-live=polite]")?.textContent).toBe("menu.pdf kept");
    expect(byId("hf-fact-sheet-error").textContent).toBe("Choose at most 2 files.");
    expect(byId("hf-fact-sheet-choose").getAttribute("aria-describedby")).toBe(
      "hf-fact-sheet-help hf-fact-sheet-error",
    );
  });
});
