import { useClientTravel } from "@ampm/api-client";
import { SectionError, ShareBar, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { dayRows, hasTravel, hereParts, travelLine, untoldLine } from "./family-travel.format";

const TITLE = "When they come";

/**
 * On which day the wedding's guests come and go home, and how many are here, for its family (CP-31, Q7, D-391). Only to
 * read, and nothing at all until somebody has said how they come, so nothing stands there while it is asked for either.
 *
 *   {isTheirs ? <FamilyTravel projectId={wedding.id} /> : null}
 */
export function FamilyTravel({ projectId }: { readonly projectId: string }) {
  const { data, isError, error, refetch } = useClientTravel(projectId);
  if (isError) return <SectionError title={TITLE} error={error} onRetry={() => void refetch()} />;
  const numbers = data?.numbers;
  if (!numbers || !hasTravel(numbers)) return null;
  const parts = hereParts(numbers);
  const untold = untoldLine(numbers);
  return (
    <Panel title={TITLE} testID="family-travel">
      {parts.length > 0 ? <ShareBar hasShortWords parts={parts} testID="travel-share" /> : null}
      <Text>{travelLine(numbers)}</Text>
      <FactRows items={dayRows(numbers.days)} />
      {untold ? <Text tone="muted">{untold}</Text> : null}
    </Panel>
  );
}
