import type { HotelFormSectionKey } from "@ampm/core";

import { ButtonLink } from "@/components/site/button-link";

import { HOTEL_FORM_ROUTES, nextSectionOf, sectionPath } from "../hotel-form-routes";
import { SECTION_TITLES, SECTIONS_COPY } from "../sections-copy";
import { SaveLine } from "./save-line";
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

/**
 * Under the questions: the save line while the form can change, then Next and Back; past a rule from edge
 * to edge on a phone (AmHotelVenue).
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
    <div className="order-last -mx-5 flex flex-col gap-3 border-t border-subtle px-5 pt-4 md:mx-0 md:gap-4 md:border-t-0 md:px-0 md:pt-0">
      {editor.isReadOnly ? null : (
        <SaveLine
          save={editor.save}
          problem={editor.problem}
          hasMarked={editor.hasMarked}
          onRetry={editor.retry}
        />
      )}
      <SectionNav sectionKey={sectionKey} isWaiting={isWaiting} />
    </div>
  );
}
