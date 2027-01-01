import { useReadiness } from "@ampm/api-client";
import type { FunctionReadiness, FunctionRunOfShow } from "@ampm/core";
import { Section } from "@ampm/ui";

import { PhoneRow } from "@/components/phone-row";
import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";
import { RowEnd } from "@/features/wedding-day/row-end";
import { readinessLook } from "@/features/wedding-readiness/readiness.format";
import { weddingReadinessHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { MoreLink } from "./more-link";

export interface TodaysFunctionsProps {
  readonly projectId: string;
  /** Those of today, and any that still goes on from the night before. */
  readonly functions: readonly FunctionRunOfShow[];
}

/** Where one stands by itself, until its checks are read. */
const standingOf = ({ function: fn }: FunctionRunOfShow): FunctionReadiness | null => {
  if (fn.endedAt !== null) return "completed";
  return fn.wentLiveAt === null ? null : "live";
};

/**
 * The functions of today with how ready each is, and the way to its checks, where it goes live and is said to be over
 * (TW-76). Nothing on a day without any.
 *
 *   <TodaysFunctions projectId={wedding.id} functions={todaysFunctions(functions, now)} />
 */
export function TodaysFunctions({ projectId, functions }: TodaysFunctionsProps) {
  const link = usePageLink();
  const { data } = useReadiness(projectId);
  if (functions.length === 0) return null;
  const href = weddingReadinessHref(projectId);
  const readinessOf = (entry: FunctionRunOfShow): FunctionReadiness | null =>
    data?.functions.find(({ function: fn }) => fn.id === entry.function.id)?.readiness ??
    standingOf(entry);
  return (
    <Section
      title="Today’s functions"
      trailing={<MoreLink label="Checks" href={href} testID="console-checks" />}
      testID="console-functions"
    >
      <RowList>
        {functions.map((entry) => {
          const { id, name, venue, startTime } = entry.function;
          const readiness = readinessOf(entry);
          const look = readiness && readinessLook(readiness);
          const detail = [startTime, venue].filter(Boolean).join(", ");
          return (
            <PhoneRow
              key={id}
              title={name}
              detail={detail}
              trailing={
                <RowEnd mark={look ? <StatusMark label={look.label} tone={look.tone} /> : null} />
              }
              press={link(href)}
              label={[name, detail, look?.label].filter(Boolean).join(", ")}
              testID={`console-function-${id}`}
            />
          );
        })}
      </RowList>
    </Section>
  );
}
