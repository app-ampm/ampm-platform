import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CASE_STUDIES } from "@/features/our-work/case-studies";
import { CaseStudyPage } from "@/features/our-work/case-study-page";

interface PageProps {
  readonly params: Promise<{ readonly slug: string }>;
}

async function studyOf({ params }: PageProps) {
  const { slug } = await params;
  return CASE_STUDIES.find((study) => study.slug === slug);
}

export async function generateMetadata(props: PageProps): Promise<Metadata> {
  const study = await studyOf(props);
  if (!study) return {};
  return { title: `${study.title.replace(/\.$/, "")} · AMPM`, description: study.challenge };
}

// Matches the layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/** One wedding AMPM ran (AsCase); any other address is the site's not-found page. */
export default async function Page(props: PageProps) {
  const study = await studyOf(props);
  if (!study) notFound();
  return <CaseStudyPage study={study} />;
}
