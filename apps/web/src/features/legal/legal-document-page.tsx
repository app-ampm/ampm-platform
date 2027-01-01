import Link from "next/link";

import { formatDay, type LegalBlock, type PublicLegalDocument } from "@ampm/core";
import { cn, linkLabelStyles, linkStyles, textStyles } from "@ampm/ui/styles";

import { Band, ENQUIRY_HREF, SITE_COPY, SectionHeading } from "@/components/site";

import { LegalPills, type LegalHref } from "./legal-pills";
import { legalSections, type LegalSection } from "./legal-sections";

export interface LegalDocumentPageProps {
  /** Which of the three pages this is. */
  readonly current: LegalHref;
  /** The document's name, the page's heading ("Privacy"). */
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

const BODY = textStyles({ tone: "body" });

function Block({ block }: { readonly block: LegalBlock }) {
  if (block.type !== "list") return <p className={BODY}>{block.text}</p>;
  return (
    <ul className="flex list-disc flex-col gap-2 pl-5">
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
    <section className="flex flex-col gap-2 border-t border-subtle py-6 md:flex-row md:items-baseline md:gap-8">
      {section.heading ? (
        <h2
          className={cn(
            textStyles({ variant: "heading" }),
            "text-balance text-3xl md:w-5/12 md:shrink-0 xl:text-4xl",
          )}
        >
          {section.heading}
        </h2>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        {section.blocks.map((block, index) => (
          <Block key={`${block.type}-${index}`} block={block} />
        ))}
      </div>
    </section>
  );
}

/** Under the text: how to ask about it. */
function Questions() {
  return (
    <p className={cn(textStyles(), "border-t border-subtle pt-6")}>
      {`${SITE_COPY.legalQuestions} `}
      <Link
        href={ENQUIRY_HREF}
        className={cn(linkStyles({ variant: "inline" }), linkLabelStyles({ variant: "inline" }))}
      >
        {SITE_COPY.writeToUs}
      </Link>
    </p>
  );
}

/**
 * A legal text as the Super Admin published it (D-242), on ivory (AsLegal): its name, the version in force with its date,
 * the way to the other two, then each part's heading beside its words, all as text. Until then, sample wording that says
 * so.
 *
 *   <LegalDocumentPage current={TERMS_HREF} title="Terms of use" lead="…" blocks={doc.blocks} version={legalVersionOf(doc)} />
 */
export function LegalDocumentPage(props: LegalDocumentPageProps) {
  const { current, title, lead, blocks, version, isSample = false } = props;
  return (
    <>
      <Band className="gap-4 pt-8 md:pb-16 md:pt-14 xl:pb-16 xl:pt-18">
        <SectionHeading as="h1">{title}</SectionHeading>
        <p className={cn(textStyles({ tone: "body" }), "max-w-2xl text-lg lg:text-lg")}>{lead}</p>
        {version ? (
          <p className={textStyles({ variant: "bodySmall", tone: "muted" })}>
            {`Version ${version.name}, in force from ${formatDay(version.publishedAt)}`}
          </p>
        ) : null}
        <LegalPills current={current} />
      </Band>
      <Band ground="ivory" className="py-10 md:py-16 xl:py-18">
        <article aria-label={title} className="flex max-w-5xl flex-col">
          {isSample ? (
            <p role="note" className={cn(textStyles({ weight: "bold" }), "mb-6")}>
              {SITE_COPY.legalSample}
            </p>
          ) : null}
          {legalSections(blocks).map((section, index) => (
            <Section key={`${index}-${section.heading ?? ""}`} section={section} />
          ))}
          <Questions />
        </article>
      </Band>
    </>
  );
}
