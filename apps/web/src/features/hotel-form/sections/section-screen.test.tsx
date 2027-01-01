import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import {
  HOTEL_FORM_SECTION_KEYS,
  type HotelFormDraftView,
  type HotelFormSectionKey,
} from "@ampm/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DRAFT, EDITED_AT, draftWith } from "../draft.test-fixtures";
import { HOTEL_FORM_COPY } from "../hotel-form-copy";
import { momentOf, timeOfDay } from "../hotel-form-time";
import { OVERVIEW_COPY } from "../overview-copy";
import { withApi } from "../files/files.test-utils";
import { buttonsIn, decoded, signedInSite, tagsWith } from "../screen.test-utils";
import { SECTIONS_COPY } from "../sections-copy";
import { editorAt } from "./editor.test-utils";
import { ROOMS_MODEL, roomsId } from "./rooms.form";
import { RoomsSection } from "./rooms-section";
import type { SaveState } from "./section-autosave";
import { SectionScreen } from "./section-screen";
import type { RefreshNote, SectionEditor } from "./use-section-editor";

/* HF-05's frame around every section (D-190 §5): the save line, a colleague's save, a locked request, refreshes. */

const NOW = Date.parse("2026-11-26T10:00:00.000Z");

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => vi.useRealTimers());

const ROOMS = ROOMS_MODEL.fieldsOf(
  { totalRooms: 41, rows: [{ rowId: "0192f3a0-7d3e-4b1a-9c2f-000000000001", name: "Deluxe" }] },
  () => "unused",
);

function screen<F extends RefreshNote>(
  editor: SectionEditor<F>,
  draft: HotelFormDraftView = DRAFT,
  key: HotelFormSectionKey = "rooms",
  body: ReactNode = <p>Questions</p>,
): string {
  return decoded(
    renderToStaticMarkup(
      <SectionScreen sectionKey={key} draft={draft} editor={editor} reverify={null}>
        {body}
      </SectionScreen>,
    ),
  );
}

const saveLine = (save: SaveState<"rooms">, overrides: Partial<SectionEditor<typeof ROOMS>> = {}) =>
  /<p id="hf-save-line" role="status" aria-live="polite"[^>]*>([^<]*)<\/p>/.exec(
    screen(editorAt(ROOMS, { save, ...overrides })),
  )?.[1];

describe("a section's page", () => {
  it("says where it sits among the seven, under the section's title and lead", () => {
    const html = screen(editorAt(ROOMS));
    expect(html).toContain("Section 3 of 7");
    expect(html).toMatch(/<h1 [^>]*>Rooms<\/h1>/);
    expect(html).toContain("Each kind of room, suite, villa or tent");
  });

  it("leads back to the overview and on to the next section, the last to the check", () => {
    const links = (html: string) =>
      [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g)].map((m) => [
        m[1],
        m[2]?.replace(/<[^>]+>/g, ""),
      ]);
    // Before the seven sections' own list, which a desk shows beside the page.
    const own = (html: string) => links(html).slice(0, -HOTEL_FORM_SECTION_KEYS.length);
    expect(own(screen(editorAt(ROOMS)))).toEqual([
      ["/hotel-form/overview", "All sections"],
      ["/hotel-form/sections/venues", "Next: Venues"],
      ["/hotel-form/overview", "Back to the overview"],
    ]);
    expect(
      own(screen(editorAt({ noLongerOffered: "" }), DRAFT, "fact_sheet_media")),
    ).toContainEqual(["/hotel-form/review", "Check and send"]);
  });

  it("lists the seven sections beside it, each with its status, and marks the one on screen", () => {
    const nav = /<nav aria-label="All sections"[\s\S]*?<\/nav>/.exec(screen(editorAt(ROOMS)))?.[0];
    const items = [...(nav ?? "").matchAll(/<a [^>]*href="([^"]+)"[^>]*>/g)];
    expect(items.map((item) => item[1])).toEqual(
      HOTEL_FORM_SECTION_KEYS.map((key) => `/hotel-form/sections/${key}`),
    );
    expect(items.filter(([tag]) => tag.includes('aria-current="page"')).map((m) => m[1])).toEqual([
      "/hotel-form/sections/rooms",
    ]);
    expect(nav?.replace(/<[^>]+>/g, " ")).toMatch(/Venues\s+, Not started/);
  });

  it("asks for a section whose saved answers no longer read to be filled in again, and only then", () => {
    const rooms = { ...DRAFT.sections.rooms, answers: {}, isUnreadable: true };
    const unreadable = { ...DRAFT, sections: { ...DRAFT.sections, rooms } };
    const html = screen(editorAt(ROOMS), unreadable);
    expect(html).toContain(SECTIONS_COPY.unreadable.heading);
    expect(html).toContain(SECTIONS_COPY.unreadable.body);
    expect(tagsWith(html, "section", 'role="status"')).toHaveLength(1);
    expect(screen(editorAt(ROOMS))).not.toContain(SECTIONS_COPY.unreadable.heading);
  });

  it("holds the questions in one form, whose blur saves the section on leaving any field", () => {
    expect(screen(editorAt(ROOMS))).toMatch(/<form noValidate=""><fieldset[^>]*>/);
  });
});

describe("the save line, in a polite live region", () => {
  it("says the answers save as they are typed, then Saving… and Saved", () => {
    expect(saveLine({ kind: "idle" })).toBe(SECTIONS_COPY.save.idle);
    expect(saveLine({ kind: "saving" })).toBe("Saving…");
    expect(saveLine({ kind: "saved" })).toBe("Saved");
    expect(saveLine({ kind: "saved" }, { hasMarked: true })).toBe(SECTIONS_COPY.save.fixMarked);
  });

  it("says Not saved and why, with Retry", () => {
    const save = { kind: "failed" as const, message: HOTEL_FORM_COPY.errors.network };
    expect(saveLine(save)).toBe(`Not saved. ${HOTEL_FORM_COPY.errors.network}`);
    expect(buttonsIn(screen(editorAt(ROOMS, { save })))).toEqual(["Retry"]);
  });

  it("keeps Not saved and its Retry in sight on a long page, and lets Saved go by with the page", () => {
    const save = { kind: "failed" as const, message: HOTEL_FORM_COPY.errors.network };
    const around = (html: string, words: string) =>
      html.slice(0, html.indexOf(words)).split("<div").slice(-4).join("<div");
    expect(around(screen(editorAt(ROOMS, { save })), "Not saved.")).toContain("sticky bottom-0");
    expect(screen(editorAt(ROOMS, { save: { kind: "saved" } }))).not.toContain("sticky bottom-0");
  });

  it("counts a 429's wait down, and holds a save for a new code", () => {
    const waiting = {
      kind: "waiting" as const,
      message: "Too many changes in a short time.",
      retryAt: NOW + 12_000,
    };
    expect(saveLine(waiting)).toBe(
      "Not saved. Too many changes in a short time. Trying again in 0:12.",
    );
    expect(saveLine({ kind: "session" })).toBe(SECTIONS_COPY.save.session);
  });

  it("says why a section too long to save is not sent", () => {
    expect(
      saveLine(
        { kind: "idle" },
        { problem: "This section is too long to save. Keep this section under 96 KB" },
      ),
    ).toBe("Not saved. This section is too long to save. Keep this section under 96 KB");
  });
});

describe("a colleague's save", () => {
  const theirs = {
    section: "rooms" as const,
    version: 5,
    answers: { totalRooms: 44 },
    noChanges: false,
    editedBy: "Ravi Kumar",
    editedAt: EDITED_AT,
  };

  it("is announced with when and who, and Keep mine or Take theirs", () => {
    const html = screen(editorAt(ROOMS, { save: { kind: "conflict", theirs } }));
    expect(html).toMatch(/<section role="alert" aria-labelledby="hf-conflict-heading"/);
    expect(html).toContain(
      `A colleague saved this section at ${timeOfDay(EDITED_AT)} on 26 November 2026`,
    );
    expect(html).toContain("Ravi Kumar saved it after you opened it.");
    expect(buttonsIn(html)).toEqual(["Keep mine", "Take theirs"]);
  });

  it("names no one when the colleague withdrew their consent", () => {
    const unnamed = { ...theirs, editedBy: null };
    const html = screen(editorAt(ROOMS, { save: { kind: "conflict", theirs: unnamed } }));
    expect(html).toContain(SECTIONS_COPY.conflict.bodyUnnamed);
    expect(html).not.toContain("null");
  });
});

describe("a locked request", () => {
  const rooms = (editor: SectionEditor<typeof ROOMS>, draft = DRAFT) =>
    screen(
      editor,
      draft,
      "rooms",
      withApi(
        <RoomsSection editor={editor} caps={draft.caps} site={signedInSite(draft)} draft={draft} />,
      ),
    );

  it("after a refused save, says who submitted and when, keeping the unsaved text on the page", () => {
    const readOnly = {
      status: "submitted" as const,
      submittedBy: "Ravi Kumar",
      submittedAt: EDITED_AT,
    };
    const html = rooms(editorAt(ROOMS, { save: { kind: "locked", readOnly }, isReadOnly: true }));
    expect(html).toMatch(/<section role="alert" aria-labelledby="hf-locked-heading"/);
    expect(html).toContain(SECTIONS_COPY.locked.refused("Ravi Kumar", momentOf(EDITED_AT)));
    expect(html).toContain('href="/hotel-form/status"');
    const [total] = tagsWith(html, "input", `id="${roomsId("totalRooms")}"`);
    expect(total).toContain('value="41"');
    // Read-only, not disabled, so the unsaved text can be selected and copied into a correction.
    expect(total).toContain('readOnly=""');
    expect(tagsWith(html, "fieldset", "disabled")).toHaveLength(0);
    expect(html).not.toContain(">Add a room category<");
    // Nothing more saves, so there is no save line.
    expect(html).not.toContain(SECTIONS_COPY.save.held);
    expect(html).not.toContain(SECTIONS_COPY.save.idle);
  });

  it("already submitted, says so from the draft and shows the answers read-only", () => {
    const draft = draftWith({
      status: "in_review",
      state: "locked",
      submittedBy: "Asha Rao",
      submittedAt: EDITED_AT,
    });
    const html = rooms(editorAt(ROOMS, { isReadOnly: true }), draft);
    expect(html).toContain(OVERVIEW_COPY.locked.submitted("Asha Rao", momentOf(EDITED_AT)));
    expect(tagsWith(html, "input", `id="${roomsId("totalRooms")}"`)[0]).toContain('readOnly=""');
    expect(tagsWith(html, "fieldset", "disabled")).toHaveLength(0);
  });
});

describe("a refresh request", () => {
  const refresh = draftWith({ kind: "refresh" });

  it("says to fill in only what changed, offers No changes, and asks what is no longer offered", () => {
    const html = screen(editorAt(ROOMS), refresh);
    expect(html).toContain("Fill in only what changed; blanks leave our records unchanged.");
    expect(html).toContain("No changes since last time");
    expect(html).toMatch(
      /<label for="hf-rooms-noLongerOffered"[^>]*>Anything no longer offered or renamed\?<\/label>/,
    );
    expect(html).toContain("Questions");
  });

  it("puts the questions away while No changes is ticked, keeping the note", () => {
    const html = screen(editorAt(ROOMS, { noChanges: true }), refresh);
    expect(html).toContain(SECTIONS_COPY.refresh.noChangesOn);
    expect(html).not.toContain("Questions");
    expect(tagsWith(html, "input", 'id="hf-rooms-noChanges"')[0]).toContain('checked=""');
    expect(html).toContain("Anything no longer offered or renamed?");
  });

  it("asks none of it on a new hotel's request", () => {
    const html = screen(editorAt(ROOMS));
    expect(html).not.toContain("No changes since last time");
    expect(html).not.toContain("Anything no longer offered or renamed?");
    expect(html).not.toContain("Fill in only what changed");
  });
});
