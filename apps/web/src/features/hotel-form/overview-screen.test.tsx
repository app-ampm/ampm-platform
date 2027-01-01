import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DRAFT, EDITED_AT, draftView, draftWith } from "./draft.test-fixtures";
import { HOTEL_FORM_COPY } from "./hotel-form-copy";
import { momentOf } from "./hotel-form-time";
import { OVERVIEW_COPY } from "./overview-copy";
import { ME, buttonsIn, decoded, flowAt, overviewOf } from "./screen.test-utils";
import type { DraftView, MeView } from "./use-hotel-form-flow";

/* HF-04, the overview (D-190 §5; plan §4.4 and §8): where signing in lands. */

vi.mock("@/components/bot-check/use-bot-check", () => ({
  useBotCheck: () => ({
    ref: () => undefined,
    check: { status: "checking" },
    token: null,
    reset: () => undefined,
  }),
}));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.parse("2026-11-26T10:00:00.000Z"));
});

afterEach(() => vi.useRealTimers());

const loaded: MeView = { data: ME, isLoading: false, error: null, retry: () => undefined };
const overview = (draft: DraftView = draftView(), me: MeView = loaded) =>
  decoded(
    overviewOf(
      flowAt({ phase: { kind: "signed_in", reverify: null }, session: "s" }, { me, draft }),
    ),
  );

/** Each link of the page: where it goes, and its words. */
function linksIn(html: string): [string, string][] {
  return [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((match) => [
    match[1] ?? "",
    (match[2] ?? "").replace(/<[^>]+>/g, ""),
  ]);
}

describe("HF-04, the overview", () => {
  it("lists the seven sections in order, each a link with its status as a word", () => {
    const list = /<ol[^>]*>([\s\S]*?)<\/ol>/.exec(overview())?.[1] ?? "";
    const links = linksIn(list);
    expect(links.map(([href]) => href)).toEqual([
      "/hotel-form/sections/property",
      "/hotel-form/sections/contact",
      "/hotel-form/sections/rooms",
      "/hotel-form/sections/venues",
      "/hotel-form/sections/booking_terms",
      "/hotel-form/sections/food_beverage",
      "/hotel-form/sections/fact_sheet_media",
    ]);
    const words = links.map(([, text]) => text);
    expect(words[0]).toContain("Property and location");
    expect(words[0]).toContain("Started");
    expect(words[1]).toContain("Done");
    expect(words[3]).toContain("Not started");
    // A section says Not started until something in it is saved, whatever its completeness.
    expect(words[6]).toContain("Not started");
  });

  it("says who saved each section last and when, and how many sections are done", () => {
    const html = overview();
    expect(html).toContain(`Last saved by Ravi Kumar ${momentOf(EDITED_AT)}`);
    expect(html).toContain("1 of 7 sections done");
  });

  it("says you saved a section you saved last, told by person: not by a name a colleague may share", () => {
    const html = overview();
    expect(html).toContain(OVERVIEW_COPY.sections.lastSavedByYou(momentOf(EDITED_AT)));
    expect(html).not.toContain(`Last saved by Asha Rao`);
  });

  it("offers to send files first when time is short, in the fact sheet section, with no upload control yet", () => {
    const html = overview();
    expect(html).toContain(OVERVIEW_COPY.quickStart.heading);
    expect(linksIn(html)).toContainEqual([
      "/hotel-form/sections/fact_sheet_media",
      "Send files first",
    ]);
    expect(html).not.toContain('type="file"');
  });

  it("says the form can wait, until when the link works, and that anyone with the link reads the answers", () => {
    const html = overview();
    expect(html).toContain("You can stop and carry on later, and this link works until");
    expect(html).toContain("Who sees this?");
    expect(html).toContain("Anyone with this link can see what has been entered");
  });

  it("names who else is helping, and marks the person as you", () => {
    const html = overview();
    const people = [...html.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((item) =>
      [...(item[1] ?? "").matchAll(/<p[^>]*>([^<]*)<\/p>/g)].map((line) => line[1]),
    );
    expect(people).toContainEqual(["Asha Rao, you", "General Manager"]);
    expect(people).toContainEqual(["Ravi Kumar", "Director of Sales"]);
    expect(html).not.toContain(OVERVIEW_COPY.helpers.onlyYou);
    const alone = overview(draftView({ ...DRAFT, contributors: [DRAFT.contributors[0]!] }));
    expect(alone).toContain(OVERVIEW_COPY.helpers.onlyYou);
  });

  it("calls a person who withdrew their consent a colleague, naming them nowhere", () => {
    const unnamed = { fullName: null, designation: null, isYou: false };
    const sections = {
      ...DRAFT.sections,
      contact: { ...DRAFT.sections.contact, lastEditedBy: null, isLastSaveYours: false },
    };
    const html = overview(
      draftView({ ...DRAFT, sections, contributors: [DRAFT.contributors[0]!, unnamed] }),
    );
    expect(html).toContain(OVERVIEW_COPY.helpers.unnamed);
    expect(html).toContain(
      OVERVIEW_COPY.sections.lastSavedUnnamed(momentOf(DRAFT.sections.contact.lastEditedAt!)),
    );
    expect(html).not.toContain("null");
    expect(html).not.toContain(OVERVIEW_COPY.helpers.onlyYou);
  });

  it("leads on to the first section not done, the page's gold action, and to the check, while the form is open", () => {
    const html = overview();
    expect(linksIn(html)[0]).toEqual([
      "/hotel-form/sections/property",
      "Carry on with property and location",
    ]);
    expect(linksIn(html)).toContainEqual(["/hotel-form/review", "Check and send"]);
    expect(html.match(/bg-brand(?![\w/-])/g)?.length ?? 0).toBeGreaterThan(0);
    expect(buttonsIn(html)).toEqual(["Edit your details", "Sign out"]);
  });

  it("leads on to the check alone once every section is done", () => {
    const done = { version: 2, isComplete: true };
    const { sections } = DRAFT;
    const all = {
      property: { ...sections.property, ...done },
      contact: { ...sections.contact, ...done },
      rooms: { ...sections.rooms, ...done },
      venues: { ...sections.venues, ...done },
      booking_terms: { ...sections.booking_terms, ...done },
      food_beverage: { ...sections.food_beverage, ...done },
      fact_sheet_media: { ...sections.fact_sheet_media, ...done },
    };
    const html = overview(draftView({ ...DRAFT, sections: all }));
    expect(html).toContain("7 of 7 sections done");
    const checks = linksIn(html).filter(([href]) => href === "/hotel-form/review");
    expect(checks).toEqual([["/hotel-form/review", "Check and send"]]);
  });

  it("says when AMPM asked for changes", () => {
    const me = { ...ME, request: { ...ME.request, status: "changes_requested" as const } };
    const html = overview(draftView(draftWith({ status: "changes_requested" })), {
      ...loaded,
      data: me,
    });
    expect(html).toContain(OVERVIEW_COPY.changesRequested.heading);
    expect(html).toContain(OVERVIEW_COPY.changesRequested.bodyWithoutNote);
    expect(html).not.toContain(OVERVIEW_COPY.changesRequested.noteLabel);
    expect(linksIn(html)).toContainEqual(["/hotel-form/review", "Check and send"]);
  });

  it("HF-07: quotes the note AMPM sent the request back with, under the changes-requested banner", () => {
    const me = { ...ME, request: { ...ME.request, status: "changes_requested" as const } };
    const note = "Please add the room sizes.\nAnd the banquet hall's capacity.";
    const draft = draftWith({ status: "changes_requested", changesRequestedNote: note });
    const html = overview(draftView(draft), { ...loaded, data: me });
    const banner = /<section aria-labelledby="hf-banner"[\s\S]*?<\/section>/.exec(html)?.[0] ?? "";
    expect(banner).toContain(OVERVIEW_COPY.changesRequested.heading);
    expect(banner).toContain(OVERVIEW_COPY.changesRequested.body);
    expect(banner).toContain(OVERVIEW_COPY.changesRequested.noteLabel);
    expect(banner).toContain(`<blockquote id="hf-changes-note"`);
    expect(banner).toContain(note);
    // AMPM's own note on the request still has its own place below.
    expect(html).toContain(DRAFT.request.staffNote!);
  });

  it("HF-07: shows no changes-requested note once the request is no longer sent back", () => {
    const me = { ...ME, request: { ...ME.request, status: "submitted" as const } };
    const draft = draftWith({
      status: "submitted",
      state: "locked",
      changesRequestedNote: "A note from an earlier round",
    });
    const html = overview(draftView(draft), { ...loaded, data: me });
    expect(html).not.toContain(OVERVIEW_COPY.changesRequested.noteLabel);
    expect(html).not.toContain("A note from an earlier round");
  });

  it("says who submitted a locked request and when, leading to its status instead", () => {
    const me = { ...ME, request: { ...ME.request, status: "submitted" as const } };
    const draft = draftWith({
      status: "submitted",
      state: "locked",
      submittedBy: "Ravi Kumar",
      submittedAt: EDITED_AT,
    });
    const html = overview(draftView(draft), { ...loaded, data: me });
    expect(html).toContain(OVERVIEW_COPY.locked.submitted("Ravi Kumar", momentOf(EDITED_AT)));
    expect(linksIn(html)).toContainEqual(["/hotel-form/status", "See where your request stands"]);
    expect(linksIn(html).map(([href]) => href)).not.toContain("/hotel-form/review");
    expect(html).not.toContain(OVERVIEW_COPY.quickStart.heading);
  });

  it("says a merged request is complete", () => {
    const me = { ...ME, request: { ...ME.request, status: "merged" as const } };
    const html = overview(draftView(draftWith({ status: "merged", state: "status_only" })), {
      ...loaded,
      data: me,
    });
    expect(html).toContain(OVERVIEW_COPY.complete.heading);
  });

  it("shows the sections loading, and a failure with Try again, under the request", () => {
    const loading = overview({
      data: undefined,
      isLoading: true,
      error: null,
      retry: () => undefined,
      clockSkewMs: 0,
    });
    expect(loading).toMatch(/role="status"[^>]*>Loading your sections…</);
    expect(loading).toContain("Seasonal refresh 2027");
    const failed = overview({
      data: undefined,
      isLoading: false,
      error: HOTEL_FORM_COPY.errors.network,
      retry: () => undefined,
      clockSkewMs: 0,
    });
    expect(failed).toContain(HOTEL_FORM_COPY.errors.network);
    expect(buttonsIn(failed)).toEqual(["Try again", "Edit your details", "Sign out"]);
  });
});
