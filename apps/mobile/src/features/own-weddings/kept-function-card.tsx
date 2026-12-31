import { useClientFunction } from "@ampm/api-client";
import type { ClientFunction } from "@ampm/core";
import { Icon, ListItem } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { familyFunctionHref, functionSpoken, functionWhen } from "./family-function.format";

export interface KeptFunctionCardProps {
  readonly projectId: string;
  readonly fn: ClientFunction;
}

/**
 * One function on the home of a phone without a signal (App-Offline): when and where, opening its page, with a tick once
 * what happens at it is on the phone too.
 *
 *   <KeptFunctionCard projectId={wedding.id} fn={sangeet} />
 */
export function KeptFunctionCard({ projectId, fn }: KeptFunctionCardProps) {
  const link = usePageLink();
  const isHere = useClientFunction(projectId, fn.id).data !== undefined;
  const spoken = [functionSpoken(fn), isHere ? "on this phone" : null];
  return (
    <ListItem
      tone="plain"
      title={fn.name}
      subtitle={`${functionWhen(fn)}, ${fn.venue?.name ?? "venue to come"}`}
      trailing={isHere ? <Icon name="check" size="sm" tone="success" /> : undefined}
      showChevron
      {...link(familyFunctionHref(projectId, fn.id))}
      accessibilityLabel={spoken.filter(Boolean).join(", ")}
      testID={`kept-function-${fn.id}`}
    />
  );
}
