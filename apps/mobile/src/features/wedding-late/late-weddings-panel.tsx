import { useState } from "react";
import { View } from "react-native";

import { useLateWeddings } from "@ampm/api-client";
import { Button, SectionError } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { daysToGo, weddingHref } from "@/features/weddings/weddings.format";

import { LateRow } from "./late-row";
import { LATE_TITLE, lateSummary, showAllWords } from "./late.format";

const SHOWN = 5;

/**
 * What is late over the reader's weddings, on the team's home (TW-01, AC-29.4, D-340): a row for each wedding, the
 * soonest first, which opens it. Nothing while it loads, or while nothing is late.
 *
 *   <LateWeddingsPanel />
 */
export function LateWeddingsPanel() {
  const late = useLateWeddings();
  const [isShowingAll, setShowingAll] = useState(false);
  if (late.isError && !late.data) {
    return (
      <SectionError title={LATE_TITLE} error={late.error} onRetry={() => void late.refetch()} />
    );
  }
  const items = late.data?.items ?? [];
  if (items.length === 0) return null;
  const now = new Date();
  const shown = isShowingAll ? items : items.slice(0, SHOWN);
  return (
    <Panel title={LATE_TITLE} className="gap-1" testID="dashboard-late">
      <View>
        {shown.map(({ wedding, ...parts }, index) => (
          <LateRow
            key={wedding.id}
            title={wedding.name}
            detail={lateSummary(parts)}
            meta={daysToGo(wedding, now)}
            href={weddingHref(wedding.id)}
            isFirst={index === 0}
            testID={`late-wedding-${wedding.id}`}
          />
        ))}
      </View>
      {shown.length < items.length ? (
        <Button
          variant="secondary"
          fullWidth
          onPress={() => setShowingAll(true)}
          testID="dashboard-late-all"
        >
          {showAllWords(items)}
        </Button>
      ) : null}
    </Panel>
  );
}
