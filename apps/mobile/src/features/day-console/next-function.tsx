import type { FunctionRunOfShow } from "@ampm/core";
import { Button, Stack, Text } from "@ampm/ui";

import { NowButtons, NowCard, NowTitle } from "@/features/wedding-day/now-card";
import { weddingReadinessHref, weddingRunOfShowHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { nextWhen, untilWords } from "./console.format";

export interface NextFunctionProps {
  readonly projectId: string;
  readonly entry: FunctionRunOfShow;
  readonly now: Date;
}

/**
 * The function that comes next, while none goes on (TW-76): when and where, how long there is, and the way to its checks,
 * where it goes live. It stands where the moment of the evening stands once it does.
 *
 *   <NextFunction projectId={wedding.id} entry={sangeet} now={now} />
 */
export function NextFunction({ projectId, entry, now }: NextFunctionProps) {
  const link = usePageLink();
  const { name, venue } = entry.function;
  const until = untilWords(entry.function, now);
  const under = [until ? name : null, venue].filter(Boolean).join(", ");
  return (
    <NowCard word="Next" when={nextWhen(entry, now)} testID="console-next">
      <Stack gap={1}>
        <NowTitle testID={until ? "console-until" : undefined}>{until ?? name}</NowTitle>
        {under ? <Text tone="primary">{under}</Text> : null}
      </Stack>
      <NowButtons>
        <Button
          size="lg"
          fullWidth
          className="md:flex-1"
          {...link(weddingReadinessHref(projectId))}
          testID="console-to-checks"
        >
          Its checks
        </Button>
        <Button
          size="lg"
          fullWidth
          variant="secondary"
          className="md:flex-1"
          {...link(weddingRunOfShowHref(projectId))}
          testID="console-to-sheet"
        >
          Run of show
        </Button>
      </NowButtons>
    </NowCard>
  );
}
