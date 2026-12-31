import { View } from "react-native";

import { useReadiness } from "@ampm/api-client";
import type { ReadinessCheck, WeddingFunction, WeddingProjectStaffView } from "@ampm/core";
import { Button, Icon, ListItem, Section, Skeleton, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";
import { PartError } from "@/features/day-phone/part-error";
import {
  checkFacts,
  checkMarkers,
  exceptionLine,
  isMet,
  requiredCount,
} from "@/features/wedding-readiness/readiness.format";
import { useReadinessPermissions } from "@/features/wedding-readiness/use-readiness-permissions";
import { weddingReadinessHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

interface CheckLineProps {
  readonly check: ReadinessCheck;
  readonly now: Date;
}

/** A gold tick for what is done, a ring for what is still open: marks to read, and no boxes to tick. */
const Mark = ({ isDone }: { readonly isDone: boolean }) => (
  <View className="w-5 items-center">
    {isDone ? (
      <Icon name="check" tone="accent" />
    ) : (
      <View className="h-3 w-3 rounded-full border border-strong" />
    )}
  </View>
);

function CheckLine({ check, now }: CheckLineProps) {
  const isDone = isMet(check, now);
  const [marker] = checkMarkers(check, now);
  const facts = [
    checkFacts(check, now),
    check.blockedReason ? `Stuck: ${check.blockedReason}` : null,
    exceptionLine(check.exception, now),
  ].filter((line) => line !== null);
  return (
    <ListItem
      tone="plain"
      title={check.title}
      titleLines={3}
      subtitle={facts.join(". ")}
      subtitleLines={4}
      leading={<Mark isDone={isDone} />}
      trailing={
        marker ? (
          // One that is late waits for somebody, as one that is stuck does.
          <StatusMark label={marker.label} tone={marker.key === "late" ? "danger" : marker.tone} />
        ) : undefined
      }
      accessible
      accessibilityLabel={[check.title, ...facts, marker?.label].filter(Boolean).join(", ")}
      testID={`function-check-${check.id}`}
    />
  );
}

export interface FunctionReadyProps {
  readonly wedding: WeddingProjectStaffView;
  readonly fn: Pick<WeddingFunction, "id" | "name" | "status">;
}

function OpenChecks({ wedding, fn }: FunctionReadyProps) {
  const link = usePageLink();
  return (
    <Button
      variant="link"
      size="sm"
      {...link(weddingReadinessHref(wedding.id))}
      accessibilityLabel={`Open the checks before ${fn.name}`}
      testID="function-checks-link"
    >
      Open the checks
    </Button>
  );
}

/**
 * What has to be right before a function (AFuncTeam's "Ready, 8 of 10"), to read: each check with whose it is and by
 * when, or who did it. They are ticked on the page of all the checks, a press away. Nothing for whoever does not read
 * them, and for a function that is called off.
 *
 *   <FunctionReady wedding={wedding} fn={fn} />
 */
export function FunctionReady({ wedding, fn }: FunctionReadyProps) {
  const { canOpen } = useReadinessPermissions(wedding);
  const { data, error, isError, refetch } = useReadiness(wedding.id, { enabled: canOpen });
  if (!canOpen || fn.status === "cancelled") return null;
  if (!data) {
    if (isError) return <PartError title="Ready" error={error} onRetry={() => void refetch()} />;
    return (
      <Section title="Ready">
        <Skeleton className="h-48 w-full" />
      </Section>
    );
  }
  const entry = data.functions.find(({ function: { id } }) => id === fn.id);
  if (!entry) return null;
  const now = new Date();
  const { required, met } = requiredCount(entry, now);
  const checks = (entry.checks ?? []).filter(({ status }) => status !== "not_applicable");
  return (
    <Section
      title={required > 0 ? `Ready, ${met} of ${required}` : "Ready"}
      trailing={<OpenChecks wedding={wedding} fn={fn} />}
      testID="function-ready"
    >
      {checks.length > 0 ? (
        <RowList>
          {checks.map((check) => (
            <CheckLine key={check.id} check={check} now={now} />
          ))}
        </RowList>
      ) : (
        <Text tone="muted">Nobody has said yet what has to be right before it.</Text>
      )}
    </Section>
  );
}
