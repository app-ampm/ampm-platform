import Link from "next/link";

import { cn, focusRingStyles, textStyles } from "@ampm/ui/styles";

import {
  Band,
  ClosingBand,
  Photo,
  PhotoOpening,
  RuledColumns,
  SectionHeading,
  capsLinkStyles,
} from "@/components/site";

import type { CaseStudy } from "./case-studies";
import { OUR_WORK_COPY as COPY, caseStudyHref } from "./our-work-content";

export const WORK_PAGE_HEADING_ID = "our-work-heading";

/** The four facts of a wedding, as the list and its own page give them. */
export function caseFacts(study: CaseStudy): readonly (readonly [label: string, value: string])[] {
  return [
    [COPY.destination, study.place],
    [COPY.guests, String(study.guests)],
    [COPY.functions, study.functions],
    [COPY.length, study.length],
  ];
}

function Facts({ study }: { readonly study: CaseStudy }) {
  return (
    <dl className="grid w-full grid-cols-2 gap-x-6 gap-y-4 lg:max-w-md">
      {caseFacts(study).map(([label, value]) => (
        <div key={label} className="border-t border-subtle pt-2.5">
          <dt className={textStyles({ variant: "bodySmall", tone: "muted" })}>{label}</dt>
          <dd className={textStyles({ weight: "bold" })}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The newest wedding, told on the page itself: its facts, two photographs and its four parts. */
function LeadCase({ study }: { readonly study: CaseStudy }) {
  const headingId = `case-${study.slug}`;
  const [first, second] = study.photos;
  return (
    <Band ground="paper" labelledBy={headingId} className="gap-9 md:gap-14">
      <div className="flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between lg:gap-18">
        <SectionHeading id={headingId} className="max-w-3xl xl:text-6.5xl">
          {study.title}
        </SectionHeading>
        <Facts study={study} />
      </div>
      <div className="flex flex-col gap-3 md:flex-row">
        <Photo
          name={first}
          sizes="(min-width: 768px) 60vw, 100vw"
          className="h-72 rounded md:h-112 md:w-2/3"
        />
        <Photo
          name={second}
          sizes="(min-width: 768px) 40vw, 100vw"
          className="h-72 rounded md:h-112 md:flex-1"
        />
      </div>
      <RuledColumns
        columns={[
          { title: COPY.challenge, children: study.challenge },
          { title: COPY.strategy, children: study.strategy },
          { title: COPY.execution, children: study.execution },
          { title: COPY.results, children: study.results },
        ]}
      />
      <Link href={caseStudyHref(study.slug)} className={capsLinkStyles}>
        {COPY.readMore}
      </Link>
    </Band>
  );
}

/** One of the others: a photograph with its name and how many came. */
function CaseTile({ study }: { readonly study: CaseStudy }) {
  return (
    <Link
      href={caseStudyHref(study.slug)}
      className={cn("group flex flex-col gap-4 rounded", focusRingStyles)}
    >
      <Photo
        name={study.photos[0]}
        sizes="(min-width: 768px) 60vw, 100vw"
        className="h-72 w-full rounded md:h-96"
      />
      <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span
          className={cn(
            textStyles({ variant: "heading" }),
            "text-3xl decoration-1 underline-offset-8 group-hover:underline xl:text-4xl",
          )}
        >
          {study.title}
        </span>
        <span className={textStyles({ variant: "bodySmall", tone: "muted" })}>
          {`${study.place}, ${COPY.guestsShort(study.guests)}`}
        </span>
      </span>
    </Link>
  );
}

/** Which tiles are the wide ones, so that the rows alternate as on the board: wide and narrow, narrow and wide. */
const WIDE_TILES = [0, 3];

function MoreCases({ studies }: { readonly studies: readonly CaseStudy[] }) {
  if (studies.length === 0) return null;
  return (
    <Band labelledBy="more-celebrations" className="gap-8 md:gap-12">
      <SectionHeading id="more-celebrations">{COPY.moreTitle}</SectionHeading>
      <ul className="grid gap-x-5 gap-y-10 md:grid-cols-5 md:gap-y-12">
        {studies.map((study, index) => (
          <li
            key={study.slug}
            className={WIDE_TILES.includes(index % 4) ? "md:col-span-3" : "md:col-span-2"}
          >
            <CaseTile study={study} />
          </li>
        ))}
      </ul>
    </Band>
  );
}

/** The weddings AMPM ran, told with the families' permission (AsWork): the newest at length, the others as photographs. */
export function OurWorkPage({ studies }: { readonly studies: readonly CaseStudy[] }) {
  const [newest, ...others] = studies;
  return (
    <>
      <PhotoOpening
        photo="mandap"
        frame={{ left: 40, top: 40 }}
        headingId={WORK_PAGE_HEADING_ID}
        heading={
          <SectionHeading as="h1" id={WORK_PAGE_HEADING_ID} className="max-w-4xl">
            {COPY.title}
          </SectionHeading>
        }
      >
        <p className={cn(textStyles({ tone: "body" }), "text-lg lg:text-lg")}>{COPY.lead}</p>
      </PhotoOpening>
      {newest ? <LeadCase study={newest} /> : null}
      <MoreCases studies={others} />
      <ClosingBand headingId="work-closing" second={null} />
    </>
  );
}
