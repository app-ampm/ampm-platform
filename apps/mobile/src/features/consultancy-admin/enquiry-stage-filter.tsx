import { useStaffDashboard, useStaffEnquiryPipeline } from "@ampm/api-client";
import { HOTEL_ENQUIRY_OPEN_STAGES, hotelEnquiryStage, type HotelEnquiryStage } from "@ampm/core";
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
      onPress={() => onChange(value === "waiting" ? null : "waiting")}
      testID="enquiry-stage-waiting"
    />
  );
}

/** At a desk the open stages stand side by side already: a chip is for what has no column, and for the one chosen. */
const hasChip = (stage: HotelEnquiryStage, value: QueueStage | null, isDesk: boolean): boolean =>
  !isDesk || stage === value || !HOTEL_ENQUIRY_OPEN_STAGES.includes(stage);

/**
 * The queue's stage filter: "All", "Waiting on AMPM" (new requests and hotel replies, across stages; the dashboard's card
 * opens it, D-233), then the stages in pipeline order, each with how many requests sit there (the counts cover the whole
 * pipeline in the reader's scope, not just the page loaded). At a desk the columns say the open stages, so only what is
 * done has a chip. A phone scrolls one row of them, with an arrow where some are hidden; from 768 they wrap.
 */
export function EnquiryStageFilter({ value, onChange }: FilterProps) {
  const isWide = useLayoutAt("md");
  const isDesk = useLayoutAt("lg");
  const stages = useStaffEnquiryPipeline().data?.stages;
  const total = stages ? Object.values(stages).reduce((sum, count) => sum + count, 0) : undefined;
  const chips = (
    <>
      <FilterChip
        label="All"
        count={total}
        selected={value === null}
        onPress={() => onChange(null)}
        testID="enquiry-stage-all"
      />
      <WaitingChip value={value} onChange={onChange} />
      {hotelEnquiryStage.options
        .filter((stage) => hasChip(stage, value, isDesk))
        .map((stage) => (
          <FilterChip
            key={stage}
            label={STAGE_LABEL[stage]}
            count={stages?.[stage]}
            selected={value === stage}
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
