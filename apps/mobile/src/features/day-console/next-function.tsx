import type { FunctionRunOfShow } from "@ampm/core";
import { Button, Card, functionLook, Row, Stack, Text } from "@ampm/ui";

import { functionWhen } from "@/features/wedding-readiness/readiness.format";
import { weddingReadinessHref, weddingRunOfShowHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { untilWords } from "./console.format";

export interface NextFunctionProps {
  readonly projectId: string;
  readonly entry: FunctionRunOfShow;
  readonly now: Date;
}

/**
 * The function that comes next, in its own colour, while none goes on (TW-76): when and where, how long there is, and the
 * way to its checks, where it goes live.
 *
 *   <NextFunction projectId={wedding.id} entry={sangeet} now={now} />
 */
export function NextFunction({ projectId, entry, now }: NextFunctionProps) {
  const link = usePageLink();
  const { function: fn } = entry;
  const until = untilWords(fn, now);
  return (
    <Card
      tone={functionLook({ key: fn.typeKey }).tone}
      className="gap-4 rounded-2xl p-4.5 md:rounded-3xl md:p-6 lg:w-96"
      testID="console-next"
    >
      <Stack gap={1}>
        <Text weight="extrabold">Next</Text>
        <Text variant="title" accessibilityRole="header" aria-level={2}>
          {fn.name}
        </Text>
        <Text weight="bold">{[functionWhen(entry), fn.venue].filter(Boolean).join(". ")}</Text>
      </Stack>
      {until ? (
        <Text variant="stat" testID="console-until">
          {until}
        </Text>
      ) : null}
      <Row gap={2.5} wrap>
        <Button variant="ink" {...link(weddingReadinessHref(projectId))} testID="console-to-checks">
          Its checks
        </Button>
        <Button
          variant="secondary"
          {...link(weddingRunOfShowHref(projectId))}
          testID="console-to-sheet"
        >
          Run of show
        </Button>
      </Row>
    </Card>
  );
}
