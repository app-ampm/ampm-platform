import type { ReactNode } from "react";

import { textStyles, type PhotoFrame, type PhotoName } from "@ampm/ui/styles";

import { Band } from "./band";
import { ButtonLink } from "./button-link";
import { PhotoBand } from "./photo-band";
import { SectionHeading } from "./section-heading";
import { SITE_COPY } from "./site-copy";
import { DEMO_HREF, ENQUIRY_HREF } from "./site-links";

/** What a band asks for: the words on a button and where it leads. */
export interface ClosingAction {
  readonly label: string;
  readonly href: string;
}

export interface ClosingBandProps {
  readonly headingId: string;
  /** "Start a conversation." unless the page asks for something else. */
  readonly title?: string | undefined;
  readonly body?: ReactNode;
  /** The gold button: the enquiry unless the page asks for something else. */
  readonly action?: ClosingAction | undefined;
  /** The outlined one beside it: the free demo, or null for none. */
  readonly second?: ClosingAction | null | undefined;
  /** The photograph it stands on; ivory without one. */
  readonly photo?: PhotoName | undefined;
  readonly frame?: PhotoFrame | undefined;
}

const ENQUIRY: ClosingAction = { label: SITE_COPY.requestConsultation, href: ENQUIRY_HREF };
const DEMO: ClosingAction = { label: SITE_COPY.tryDemo, href: DEMO_HREF };

type ActionsProps = Pick<ClosingBandProps, "action" | "second">;

/** The gold button, gold on the ivory band too, and the second way in. */
function Actions({ action = ENQUIRY, second = DEMO }: ActionsProps) {
  return (
    <div className="flex flex-col items-start gap-3 md:flex-row md:flex-wrap">
      <ButtonLink href={action.href} variant="gold" size="lg">
        {action.label}
      </ButtonLink>
      {second ? (
        <ButtonLink href={second.href} variant="secondary" size="lg">
          {second.label}
        </ButtonLink>
      ) : null}
    </div>
  );
}

/** The title at the left, and the line with the buttons at the right at a desk. */
function Words({ headingId, title, body, action, second }: ClosingBandProps) {
  return (
    <>
      <SectionHeading id={headingId} size="page" className="xl:max-w-4xl xl:text-6.5xl">
        {title ?? SITE_COPY.closingTitle}
      </SectionHeading>
      <div className="flex max-w-xl flex-col gap-5.5 xl:w-130 xl:shrink-0">
        <p className={textStyles({ tone: "body" })}>{body ?? SITE_COPY.closingBody}</p>
        <Actions action={action} second={second} />
      </div>
    </>
  );
}

/**
 * How a page of the site ends: what to do next, at the foot of a photograph or on ivory, with the one gold button.
 *
 *   <ClosingBand headingId="closing-heading" photo="lake" />
 *   <ClosingBand headingId="closing-heading" title="Not sure where to start?" action={{ label: "Ask us", href: "/contact" }} />
 */
export function ClosingBand({ photo, frame, ...words }: ClosingBandProps) {
  if (photo)
    return (
      <PhotoBand photo={photo} frame={frame} labelledBy={words.headingId}>
        <Words {...words} />
      </PhotoBand>
    );
  return (
    <Band
      ground="ivory"
      labelledBy={words.headingId}
      className="gap-6 xl:flex-row xl:items-end xl:justify-between xl:gap-16 xl:py-24"
    >
      <Words {...words} />
    </Band>
  );
}
