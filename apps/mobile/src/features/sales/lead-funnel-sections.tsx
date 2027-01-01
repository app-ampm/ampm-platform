import type { ReactNode } from "react";

import type { LeadFunnelView } from "@ampm/core";
import { Section, Text } from "@ampm/ui";

import { Bars } from "@/components/bars";

import { sourceBars, statusBars } from "./lead-funnel";
import { convertedFinding, leadsNote, sourceFinding } from "./lead-funnel-words";
import { statusLabel } from "./sales.format";

/* The two parts of the leads' report (AReports), on its own page and at the head of all the reports. */

export interface LeadStagesProps {
  readonly view: LeadFunnelView;
  /** At the right of the title: the way to the whole report. */
  readonly trailing?: ReactNode;
}

/**
 * How far the leads have got, a bar for each stage.
 *
 *   <LeadStages view={funnel} />
 */
export function LeadStages({ view, trailing }: LeadStagesProps) {
  const stages = statusBars(view).map(({ status, count, fraction }) => ({
    key: status,
    label: statusLabel(status),
    value: String(count),
    fraction,
  }));
  return (
    <Section title={convertedFinding(view)} trailing={trailing} testID="funnel-by-stage">
      <Bars bars={stages} />
      <Text className="text-md" testID="funnel-total">
        {leadsNote(view)}
      </Text>
    </Section>
  );
}

/**
 * What brought them, the busiest source first; nothing while no lead has a source.
 *
 *   <LeadSources view={funnel} />
 */
export function LeadSources({ view }: { readonly view: LeadFunnelView }) {
  const sources = sourceBars(view).map(({ sourceKey, name, count, fraction }) => ({
    key: sourceKey,
    label: name,
    value: String(count),
    fraction,
  }));
  if (sources.length === 0) return null;
  return (
    <Section title={sourceFinding(view)} testID="funnel-by-source">
      <Bars bars={sources} />
    </Section>
  );
}
