import { View } from "react-native";

import { useWeddingLate } from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";

import { Panel } from "@/components/panel";
import { PartError } from "@/features/day-phone/part-error";

import { LateRow } from "./late-row";
import { LATE_TITLE, lateLines } from "./late.format";

/**
 * What is late on a wedding, on its own page (TW-32's alerts, AC-29.4, D-340): its tasks, what its family has not
 * paid and the work nobody has signed for, each a row that opens it. Nothing while it loads, or while nothing is
 * late; a part the reader may not know is not there either.
 *
 *   <WeddingLatePanel wedding={wedding} />
 */
export function WeddingLatePanel({
  wedding,
}: {
  readonly wedding: Pick<WeddingProjectStaffView, "id">;
}) {
  const late = useWeddingLate(wedding.id);
  if (late.isError && !late.data) {
    return <PartError title={LATE_TITLE} error={late.error} onRetry={() => void late.refetch()} />;
  }
  const lines = late.data ? lateLines(wedding.id, late.data, new Date()) : [];
  if (lines.length === 0) return null;
  return (
    <Panel title={LATE_TITLE} className="gap-1" testID="wedding-late">
      <View>
        {lines.map(({ key, title, detail, href }, index) => (
          <LateRow
            key={key}
            title={title}
            detail={detail}
            href={href}
            isFirst={index === 0}
            testID={`late-${key}`}
          />
        ))}
      </View>
    </Panel>
  );
}
