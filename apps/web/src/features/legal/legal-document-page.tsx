import { formatDay, type LegalBlock, type PublicLegalDocument } from "@ampm/core";
import { cn, textStyles } from "@ampm/ui/styles";

import { Band, SITE_COPY, SectionHeading } from "@/components/site";

import { legalSections, type LegalSection } from "./legal-sections";
import { LegalSideCard, type LegalSideCardProps } from "./legal-side-card";

export interface LegalDocumentPageProps extends LegalSideCardProps {
  /** The document's name, the page's heading ("Privacy notice"). */
  readonly title: string;
  /** What the document is about, in one line. */
  readonly lead: string;
  readonly blocks: readonly LegalBlock[];
  /** The version in force and when it was published; absent for the refund page's own statement. */
  readonly version?: { readonly name: string; readonly publishedAt: string } | undefined;
  /** Sample wording (D-253): said above the text, until AMPM publishes its own. */
  readonly isSample?: boolean;
}

/** The version line's facts from the API's answer. */
export function legalVersionOf(document: PublicLegalDocument): LegalDocumentPageProps["version"] {
  return { name: document.version, publishedAt: document.publishedAt };
}

const BODY = cn(textStyles({ tone: "muted" }), "text-lg");

function Block({ block }: { readonly block: LegalBlock }) {
  if (block.type !== "list") return <p className={BODY}>{block.text}</p>;
  return (
    <ul className="flex list-disc flex-col gap-2 pl-6">
      {block.items.map((item, index) => (
        <li key={`${index}-${item}`} className={BODY}>
          {item}
        </li>
      ))}
    </ul>
  );
}

/** One part of the text: its heading beside what it says from a tablet, over it on a phone. */
function Section({ section }: { readonly section: LegalSection }) {
  return (
    <section className="flex flex-col gap-2 border-t-1.5 border-subtle py-6 first:border-t-0 first:pt-0 md:flex-row md:gap-8">
      {section.heading ? (
        <h2
          className={cn(
            textStyles({ variant: "heading" }),
            "text-balance md:w-1/3 md:shrink-0 md:text-3xl",
          )}
        >
          {section.heading}
        </h2>
      ) : null}
      <div className="flex max-w-3xl flex-1 flex-col gap-4">
        {section.blocks.map((block, index) => (
          <Block key={`${block.type}-${index}`} block={block} />
        ))}
      </div>
    </section>
  );
}

/**
 * A legal text as the Super Admin published it (D-242), on paper: its name, the version in force with
 * its date, then each part's heading beside its words, all as text, with a card for questions. Until
 * then, sample wording that says so.
 *
 *   <LegalDocumentPage title="Terms of use" lead="…" blocks={doc.blocks} version={legalVersionOf(doc)}
 *     other={{ href: "/privacy", label: "Privacy notice" }} />
 */
export function LegalDocumentPage({
  title,
  lead,
  blocks,
  version,
  isSample = false,
  other,
}: LegalDocumentPageProps) {
  return (
    <>
      <Band className="gap-3.5 pt-4 md:gap-4 md:pb-14 md:pt-10 xl:pb-14 xl:pt-10">
        <SectionHeading as="h1">{title}</SectionHeading>
        <p className={cn(textStyles({ tone: "body" }), "text-lg md:max-w-2xl md:text-xl")}>
          {lead}
        </p>
        {version ? (
          <p className={textStyles({ variant: "bodySmall", tone: "muted" })}>
            {`Version ${version.name}, in force from ${formatDay(version.publishedAt)}`}
          </p>
        ) : null}
      </Band>
      <Band
        ground="paper"
        className="gap-10 py-10 md:py-13 lg:flex-row lg:items-start lg:gap-16 xl:pb-20 xl:pt-13"
      >
        <article aria-label={title} className="flex min-w-0 flex-1 flex-col">
          {isSample ? (
            <p role="note" className={cn(textStyles({ weight: "bold" }), "mb-6 text-lg")}>
              {SITE_COPY.legalSample}
            </p>
          ) : null}
          {legalSections(blocks).map((section, index) => (
            <Section key={`${index}-${section.heading ?? ""}`} section={section} />
          ))}
        </article>
        <LegalSideCard other={other} />
      </Band>
    </>
  );
}
