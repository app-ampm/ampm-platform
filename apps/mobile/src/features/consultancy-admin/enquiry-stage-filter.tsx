import { useStaffDashboard, useStaffEnquiryPipeline } from "@ampm/api-client";
import { hotelEnquiryStage } from "@ampm/core";
import { FilterChip, Row, ScrollRow, useLayoutAt } from "@ampm/ui";

import { STAGE_LABEL } from "./enquiry-next-step";
import type { QueueStage } from "./queue-filter";

const STAGES_NAME = "Filter by pipeline stage";

interface FilterProps {
  readonly value: QueueStage | null;
  readonly onChange: (stage: QueueStage | null) => void;
}

/** "Waiting on AMPM", counted as the dashboard counts it (the same query, so one request). */
function WaitingChip({ value, onChange }: FilterProps) {
  const waiting = useStaffDashboard().data?.enquiries?.waiting;
  return (
    <FilterChip
      label="Waiting on AMPM"
      count={waiting}
      selected={value === "waiting"}
      icon={value === "waiting" ? "check" : undefined}
      onPress={() => onChange(value === "waiting" ? null : "waiting")}
      testID="enquiry-stage-waiting"
    />
  );
}

/**
 * The queue's pipeline filter: "All", "Waiting on AMPM" (new enquiries and hotel replies, across stages;
 * the dashboard's card opens it, D-233), then one chip per stage in pipeline order, each with how many
 * enquiries sit there (the counts cover the whole pipeline in the reader's scope, not just the page
 * loaded). A phone scrolls one row of them, with an arrow where some are hidden; from 768 they wrap, so
 * every stage is in sight. The chosen chip is solid peacock with a check, so it never reads by colour
 * alone; until the counts arrive the chips show their names only.
 */
export function EnquiryStageFilter({ value, onChange }: FilterProps) {
  const isWide = useLayoutAt("md");
  const stages = useStaffEnquiryPipeline().data?.stages;
  const total = stages ? Object.values(stages).reduce((sum, count) => sum + count, 0) : undefined;
  const chips = (
    <>
      <FilterChip
        label="All"
        count={total}
        selected={value === null}
        icon={value === null ? "check" : undefined}
        onPress={() => onChange(null)}
        testID="enquiry-stage-all"
      />
      <WaitingChip value={value} onChange={onChange} />
      {hotelEnquiryStage.options.map((stage) => (
        <FilterChip
          key={stage}
          label={STAGE_LABEL[stage]}
          count={stages?.[stage]}
          selected={value === stage}
          icon={value === stage ? "check" : undefined}
          onPress={() => onChange(value === stage ? null : stage)}
          testID={`enquiry-stage-${stage}`}
        />
      ))}
    </>
  );
  const named = { accessibilityLabel: STAGES_NAME, testID: "enquiry-stage-filter" } as const;
  return isWide ? (
    <Row gap={2} wrap {...named}>
      {chips}
    </Row>
  ) : (
    <ScrollRow bleeds {...named}>
      {chips}
    </ScrollRow>
  );
}
