import { cn, textStyles } from "@ampm/ui/styles";

import {
  Band,
  ClosingBand,
  OUR_WORK_HREF,
  Photo,
  PhotoOpening,
  RuledRows,
  SectionHeading,
} from "@/components/site";

import type { CaseStudy } from "./case-studies";
import { OUR_WORK_COPY as COPY } from "./our-work-content";
import { caseFacts } from "./our-work-page";

const HEADING_ID = "case-heading";

function Facts({ study }: { readonly study: CaseStudy }) {
  return (
    <Band className="md:py-16 xl:py-18">
      <dl className="grid grid-cols-2 gap-6 lg:grid-cols-4 lg:gap-10">
        {caseFacts(study).map(([label, value]) => (
          <div key={label} className="flex flex-col gap-1 border-t-2 border-brand pt-3.5">
            <dt className={textStyles({ variant: "bodySmall", tone: "muted" })}>{label}</dt>
            <dd className={cn(textStyles({ variant: "title" }), "text-3xl xl:text-4xl")}>
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </Band>
  );
}

/** What mattered to the family, in their words. */
function Asked({ paragraphs }: { readonly paragraphs: readonly string[] }) {
  return (
    <Band ground="paper" labelledBy="case-asked" className="gap-6 lg:flex-row lg:gap-18 xl:py-24">
      <SectionHeading id="case-asked" className="lg:w-5/12">
        {COPY.askedTitle}
      </SectionHeading>
      <div className="flex max-w-2xl flex-col gap-4.5 lg:flex-1">
        {paragraphs.map((paragraph) => (
          <p key={paragraph} className={cn(textStyles(), "text-lg lg:text-lg")}>
            {paragraph}
          </p>
        ))}
      </div>
    </Band>
  );
}

function Pictures({ study }: { readonly study: CaseStudy }) {
  const [, second, third] = study.photos;
  return (
    <div className="flex flex-col gap-2 py-2 lg:flex-row">
      <Photo
        name={second}
        sizes="(min-width: 1024px) 40vw, 100vw"
        className="h-72 md:h-112 lg:h-120 lg:w-2/5"
      />
      <Photo
        name={third}
        sizes="(min-width: 1024px) 60vw, 100vw"
        className="h-72 md:h-112 lg:h-120 lg:w-3/5"
      />
    </div>
  );
}

function Quote({ quote }: { readonly quote: CaseStudy["quote"] }) {
  if (!quote) return null;
  return (
    <Band ground="gold" className="xl:py-21">
      <figure className="flex max-w-5xl flex-col gap-4">
        <blockquote>
          <p className={cn(textStyles({ variant: "title" }), "text-5xl xl:text-6xl")}>
            {`“${quote.words}”`}
          </p>
        </blockquote>
        {quote.names ? (
          <figcaption className={textStyles({ weight: "bold" })}>{quote.names}</figcaption>
        ) : null}
      </figure>
    </Band>
  );
}

/** One wedding (AsCase): what the family asked for, how AMPM built it, and what they said of it. */
export function CaseStudyPage({ study }: { readonly study: CaseStudy }) {
  return (
    <>
      <PhotoOpening
        photo={study.photos[0]}
        headingId={HEADING_ID}
        heading={
          <SectionHeading as="h1" id={HEADING_ID} className="max-w-4xl">
            {study.title}
          </SectionHeading>
        }
      >
        <p className={cn(textStyles({ tone: "body" }), "text-lg lg:text-lg")}>{study.about}</p>
      </PhotoOpening>
      <Facts study={study} />
      <Asked paragraphs={study.asked} />
      <Pictures study={study} />
      <Band labelledBy="case-built" className="gap-8 md:gap-11 xl:py-24">
        <SectionHeading id="case-built">{COPY.builtTitle}</SectionHeading>
        <RuledRows rows={study.built.map(({ title, text }) => ({ title, children: text }))} />
      </Band>
      <Quote quote={study.quote} />
      <ClosingBand headingId="case-closing" second={{ label: COPY.back, href: OUR_WORK_HREF }} />
    </>
  );
}
