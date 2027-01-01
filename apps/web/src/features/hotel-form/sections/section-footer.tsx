import type { HotelFormSectionKey } from "@ampm/core";
import { cn } from "@ampm/ui/styles";

import { ButtonLink } from "@/components/site/button-link";

import { HOTEL_FORM_ROUTES, nextSectionOf, sectionPath } from "../hotel-form-routes";
import { SECTION_TITLES, SECTIONS_COPY } from "../sections-copy";
import { isNotSaved, SaveLine } from "./save-line";
import type { SectionEditor } from "./use-section-editor";

const COPY = SECTIONS_COPY;

/**
 * On, in gold: the next section, or the check after the last; and back to the overview. Outlined while the page
 * asks for a new code first: that is its gold button then.
 */
function SectionNav({
  sectionKey,
  isWaiting,
}: {
  readonly sectionKey: HotelFormSectionKey;
  readonly isWaiting: boolean;
}) {
  const next = nextSectionOf(sectionKey);
  return (
    <nav
      aria-label={COPY.nav.label}
      className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center"
    >
      <ButtonLink
        href={next === null ? HOTEL_FORM_ROUTES.review : sectionPath(next)}
        variant={isWaiting ? "secondary" : "primary"}
        size="lg"
        wraps
        className="self-stretch md:self-auto"
      >
        {next === null ? COPY.nav.review : COPY.nav.next(SECTION_TITLES[next].title)}
      </ButtonLink>
      <ButtonLink
        href={HOTEL_FORM_ROUTES.overview}
        variant="secondary"
        size="lg"
        className="self-stretch md:self-auto"
      >
        {COPY.nav.back}
      </ButtonLink>
    </nav>
  );
}

/** Past a rule from edge to edge on a phone, after what the answers draw (AmHotelVenue). */
const UNDER_THE_QUESTIONS =
  "order-last -mx-5 border-t border-subtle px-5 pt-4 md:mx-0 md:border-t-0 md:px-0 md:pt-0";

/** At the foot of the window wherever the person is on a long page, until what they typed is saved. */
const IN_SIGHT = "sticky bottom-0 z-raised bg-surface py-3 md:border-t md:py-3";

/** Close under the save line, which the column's own gap would part from it. */
const UNDER_THE_LINE = "order-last -mt-6 md:-mt-8";

/**
 * Under the questions: the save line while the form can change, then Next and Back. What is not saved is said at
 * the foot of the window, for a section is many windows long. Both stand in the questions' own column: a line kept
 * in sight keeps to the box round it.
 *
 *   <SectionFooter sectionKey="rooms" editor={editor} isWaiting={reverify !== null} />
 */
export function SectionFooter<F>({
  sectionKey,
  editor,
  isWaiting,
}: {
  readonly sectionKey: HotelFormSectionKey;
  readonly editor: SectionEditor<F>;
  /** A new code is asked for over the questions. */
  readonly isWaiting: boolean;
}) {
  return (
    <>
      {editor.isReadOnly ? null : (
        <div className={cn(UNDER_THE_QUESTIONS, isNotSaved(editor) && IN_SIGHT)}>
          <SaveLine
            save={editor.save}
            problem={editor.problem}
            hasMarked={editor.hasMarked}
            onRetry={editor.retry}
          />
        </div>
      )}
      <div className={editor.isReadOnly ? UNDER_THE_QUESTIONS : UNDER_THE_LINE}>
        <SectionNav sectionKey={sectionKey} isWaiting={isWaiting} />
      </div>
    </>
  );
}
