import { ScreenHeader } from "@ampm/ui";

import { vendorsHeadline, VENDORS_LINE, whoQuestion } from "./family-vendors.format";
import { useShownWork } from "./use-shown-work";
import { chooseLine } from "./vendors-page.format";

/**
 * Over the family's vendors (AVendors2): what the cards under it ask, "Who takes the photos?", with how many there are
 * and by when; and how many are settled and left to choose while the work on show asks nothing.
 *
 *   <VendorsTitle projectId={wedding.id} />
 */
export function VendorsTitle({ projectId }: { readonly projectId: string }) {
  const { works = [], shown } = useShownWork(projectId);
  if (shown?.standing === "choose")
    return (
      <ScreenHeader
        size="display"
        title={whoQuestion(shown)}
        subtitle={chooseLine(shown, new Date())}
      />
    );
  return (
    <ScreenHeader
      size="display"
      title={vendorsHeadline(works)}
      subtitle={works.length > 0 ? VENDORS_LINE : undefined}
    />
  );
}
