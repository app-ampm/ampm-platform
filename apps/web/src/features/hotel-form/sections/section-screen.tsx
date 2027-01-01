import { useRef, type FocusEvent, type ReactNode } from "react";

import {
  HOTEL_FORM_SECTION_KEYS,
  type HotelFormDraftView,
  type HotelFormSectionKey,
} from "@ampm/core";
import { cn, calloutStyles, textStyles } from "@ampm/ui/styles";
import { CheckboxField, ReadOnlyFields, TextAreaField } from "@ampm/web-forms";

import { columnsStyles, mainColumnStyles, sideColumnStyles } from "../form-card.styles";
import { QuietLine } from "../form-parts";
import { HOTEL_FORM_ROUTES } from "../hotel-form-routes";
import { useFocusAfterPanel } from "../reverify-panel";
import { SECTION_TITLES, SECTIONS_COPY } from "../sections-copy";
import { StepShell } from "../step-shell";
import { FieldPart } from "./field-group";
import { fieldId } from "./field-values";
import { ConflictBanner, LockedBanner, UnreadableBanner } from "./section-banners";
import { SectionFooter } from "./section-footer";
import { SectionList } from "./section-list";
import { useFocusOnLock } from "./use-focus-on-lock";
import type { RefreshNote, SectionEditor } from "./use-section-editor";

const COPY = SECTIONS_COPY;

/** The section's heading: focus goes back to it after a choice or a new code took the place it was. */
export const SECTION_HEADING_ID = "hf-section-heading";

const focusHeading = () => document.getElementById(SECTION_HEADING_ID)?.focus();

/** Answers that no longer read, a colleague's save and a locked request, over the questions. */
function SectionNotices<F>({
  sectionKey,
  editor,
  draft,
}: {
  readonly sectionKey: HotelFormSectionKey;
  readonly editor: SectionEditor<F>;
  readonly draft: HotelFormDraftView;
}) {
  const { save } = editor;
  return (
    <>
      {draft.sections[sectionKey].isUnreadable ? <UnreadableBanner /> : null}
      {save.kind === "conflict" ? (
        <ConflictBanner
          theirs={save.theirs}
          onKeepMine={() => {
            editor.keepMine();
            focusHeading();
          }}
          onTakeTheirs={() => {
            editor.takeTheirs();
            focusHeading();
          }}
        />
      ) : null}
      <LockedBanner refused={save.kind === "locked" ? save : null} request={draft.request} />
    </>
  );
}

/** On a refresh: "No changes since last time", and the questions or why they are put away. */
function RefreshSwitch<F>({
  sectionKey,
  editor,
  children,
}: {
  readonly sectionKey: HotelFormSectionKey;
  readonly editor: SectionEditor<F>;
  readonly children: ReactNode;
}) {
  return (
    <>
      <FieldPart>
        <CheckboxField
          id={fieldId(sectionKey, "noChanges")}
          label={COPY.refresh.noChanges}
          checked={editor.noChanges}
          onChange={(event) => editor.setNoChanges(event.target.checked)}
        />
        {editor.noChanges ? <QuietLine>{COPY.refresh.noChangesOn}</QuietLine> : null}
      </FieldPart>
      {editor.noChanges ? null : children}
    </>
  );
}

/** "Anything no longer offered or renamed?": every section's note on a refresh. */
function NoLongerOffered<F extends RefreshNote>({
  sectionKey,
  editor,
}: {
  readonly sectionKey: HotelFormSectionKey;
  readonly editor: SectionEditor<F>;
}) {
  const id = fieldId(sectionKey, "noLongerOffered");
  return (
    <FieldPart>
      <TextAreaField
        id={id}
        label={COPY.refresh.noLongerOffered}
        help={COPY.refresh.noLongerOfferedHelp}
        rows={3}
        value={editor.fields.noLongerOffered}
        onChange={(event) =>
          editor.update((fields) => ({ ...fields, noLongerOffered: event.target.value }))
        }
        error={editor.errorOf(id)}
      />
    </FieldPart>
  );
}

/** "Fill in only what changed; blanks leave our records unchanged": a refresh request's rule. */
function RefreshLead() {
  return (
    <p
      className={cn(
        calloutStyles({ look: "note" }),
        "bg-surface-elevated px-4.5 py-4",
        textStyles({ tone: "primary" }),
      )}
    >
      {COPY.refresh.lead}
    </p>
  );
}

/**
 * The questions in one form: leaving any field saves. Read-only once the request is submitted or a save
 * was refused as locked, never disabled, so the person can still select and copy what they typed.
 */
function SectionForm<F extends RefreshNote>({
  sectionKey,
  editor,
  isRefresh,
  onLeave,
  children,
}: {
  readonly sectionKey: HotelFormSectionKey;
  readonly editor: SectionEditor<F>;
  readonly isRefresh: boolean;
  /** The field just left, for the page to remember. */
  readonly onLeave: (id: string) => void;
  readonly children: ReactNode;
}) {
  const leave = (event: FocusEvent<HTMLElement>) => {
    onLeave(event.target.id);
    editor.onBlur(event);
  };
  return (
    <form noValidate onSubmit={(event) => event.preventDefault()} onBlur={leave}>
      <fieldset className="flex min-w-0 flex-col gap-10 md:gap-14">
        <ReadOnlyFields isReadOnly={editor.isReadOnly}>
          {isRefresh ? (
            <RefreshSwitch sectionKey={sectionKey} editor={editor}>
              {children}
            </RefreshSwitch>
          ) : (
            children
          )}
          {isRefresh ? <NoLongerOffered sectionKey={sectionKey} editor={editor} /> : null}
        </ReadOnlyFields>
      </fieldset>
    </form>
  );
}

export interface SectionScreenProps<F extends RefreshNote> {
  readonly sectionKey: HotelFormSectionKey;
  readonly draft: HotelFormDraftView;
  readonly editor: SectionEditor<F>;
  /** A new code asked for in place, over the section, when the session was refused. */
  readonly reverify: ReactNode;
  /** Beside the questions at a desk, under them on a phone: what the answers draw (the venues' plans). */
  readonly aside?: ReactNode;
  /** The section's questions. */
  readonly children: ReactNode;
}

/**
 * HF-05, a section's page (D-190 §5; plan §4.4 and §8; AHotelVenue): the way back to all the sections, its
 * title, where it sits among the seven and its lead, a new code in place when the session ended, a
 * colleague's save to choose over, why a locked request cannot change, the questions in one column, then
 * the save line and the way on; beside them at a desk what the answers draw and the seven sections. On a
 * refresh, "Fill in only what changed", "No changes since last time" and "Anything no longer offered or
 * renamed?". Leaving any field saves the section; the questions are read-only (selectable, never disabled)
 * once the request is submitted.
 *
 *   <SectionScreen sectionKey="rooms" draft={draft} editor={editor} reverify={null}>…</SectionScreen>
 */
export function SectionScreen<F extends RefreshNote>(props: SectionScreenProps<F>) {
  const { sectionKey, draft, editor, reverify, aside, children } = props;
  const isRefresh = draft.request.kind === "refresh";
  const place = COPY.place(
    HOTEL_FORM_SECTION_KEYS.indexOf(sectionKey) + 1,
    HOTEL_FORM_SECTION_KEYS.length,
  );
  // The field the person left last: where focus goes back to once a new code was entered in place.
  const lastField = useRef("");
  useFocusAfterPanel(reverify !== null, [lastField.current], SECTION_HEADING_ID);
  // Turned read-only under a control that went or is disabled: focus to the locked banner's heading.
  useFocusOnLock(editor.isReadOnly, SECTION_HEADING_ID);
  return (
    <StepShell
      headingId={SECTION_HEADING_ID}
      back={{ href: HOTEL_FORM_ROUTES.overview, words: COPY.nav.all }}
      title={SECTION_TITLES[sectionKey].title}
      lead={`${place}. ${SECTION_TITLES[sectionKey].lead}`}
      layout="page"
    >
      <div className={columnsStyles}>
        {/* On a phone its parts stand in the page's own column, so the drawing comes before the way on. */}
        <div className={cn(mainColumnStyles, "contents lg:flex")}>
          {reverify}
          <SectionNotices sectionKey={sectionKey} editor={editor} draft={draft} />
          {isRefresh ? <RefreshLead /> : null}
          <SectionForm
            sectionKey={sectionKey}
            editor={editor}
            isRefresh={isRefresh}
            onLeave={(id) => {
              lastField.current = id;
            }}
          >
            {children}
          </SectionForm>
          <SectionFooter sectionKey={sectionKey} editor={editor} isWaiting={reverify !== null} />
        </div>
        <div className={cn(sideColumnStyles, !aside && "hidden lg:flex")}>
          {aside}
          <SectionList current={sectionKey} sections={draft.sections} />
        </div>
      </div>
    </StepShell>
  );
}
