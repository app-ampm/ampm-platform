import { ScreenHeader } from "@ampm/ui";

import { useWindowClass } from "@/navigation/use-window-class";

import { vendorsHeadline, VENDORS_LINE, whoQuestion } from "./family-vendors.format";
import { useShownWork } from "./use-shown-work";

/**
 * Over the family's vendors: how many are settled and left to choose at a desk, and on a phone what the cards under it
 * ask, "Who takes the photos?".
 *
 *   <VendorsTitle projectId={wedding.id} />
 */
export function VendorsTitle({ projectId }: { readonly projectId: string }) {
  const { isWide } = useWindowClass();
  const { works, shown } = useShownWork(projectId);
  const headline = vendorsHeadline(works ?? []);
  if (isWide)
    return (
      <ScreenHeader
        size="display"
        title={headline}
        subtitle={works && works.length > 0 ? VENDORS_LINE : undefined}
      />
    );
  const isAsking = shown?.standing === "choose";
  return <ScreenHeader size="display" title={isAsking ? whoQuestion(shown) : headline} />;
}
