import { useCheckIns } from "@ampm/api-client";
import { Skeleton, Button } from "@ampm/ui";

import { checkInHref, functionAtDoor } from "@/features/check-ins/check-ins.format";
import { DoorCard } from "@/features/check-ins/door-card";
import { PartError } from "@/features/day-phone/part-error";
import { usePageLink } from "@/navigation/use-page-link";

import type { ConsolePartProps } from "./arriving-panel";

/**
 * How many of the guests of the function in hand are in, and the way to check them in (TW-76, D-422). Nothing on a day without
 * one.
 *
 *   <DoorPanel wedding={wedding} now={now} refetchInterval={20_000} />
 */
export function DoorPanel({ wedding: { id: projectId }, now, refetchInterval }: ConsolePartProps) {
  const link = usePageLink();
  const { data, error, refetch } = useCheckIns(projectId, { refetchInterval });
  if (!data) {
    if (!error) return <Skeleton className="h-32 w-full rounded-3xl" />;
    return <PartError title="In the room" error={error} onRetry={() => void refetch()} />;
  }
  const entry = functionAtDoor(data.functions, now);
  if (!entry) return null;
  return (
    <DoorCard entry={entry} now={now}>
      <Button
        variant="ink"
        className="self-start"
        {...link(checkInHref(projectId))}
        testID="console-check-in"
      >
        Check guests in
      </Button>
    </DoorCard>
  );
}
