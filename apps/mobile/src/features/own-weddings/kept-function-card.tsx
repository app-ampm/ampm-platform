import { useClientFunction } from "@ampm/api-client";
import type { ClientFunction } from "@ampm/core";
import { Card, FunctionMark, Icon, Stack, Text } from "@ampm/ui";

import { functionLook } from "@/features/wedding-functions/function-look";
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
    <Card
      tone="night"
      padding="none"
      className="flex-row items-center gap-3.5 rounded-xl px-3.5 py-3"
      {...link(familyFunctionHref(projectId, fn.id))}
      accessibilityLabel={spoken.filter(Boolean).join(", ")}
      testID={`kept-function-${fn.id}`}
    >
      <FunctionMark of={functionLook(fn.type).colour} size="lg" />
      <Stack gap={1} className="min-w-0 flex-1">
        <Text variant="heading" accessibilityRole="none">
          {fn.name}
        </Text>
        <Text tone="muted">{`${functionWhen(fn)}, ${fn.venue?.name ?? "venue to come"}`}</Text>
      </Stack>
      {isHere ? <Icon name="check" tone="success" /> : null}
    </Card>
  );
}
