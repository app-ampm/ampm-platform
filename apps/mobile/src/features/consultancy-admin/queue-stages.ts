import {
  HOTEL_ENQUIRY_OPEN_STAGES,
  hotelEnquiryStage,
  hotelEnquiryStageOf,
  type HotelEnquiryPipelineView,
  type HotelEnquiryStaffView,
  type HotelEnquiryStage,
} from "@ampm/core";

import type { QueueFilter } from "./queue-filter";

/*
 * The queue by stage (ARequestQueue): which requests stand under which heading, and how many the heading says. Pure, so
 * it is tested without rendering.
 */

/** One stage of the queue: its requests in the API's order, and how many there are of them. */
export interface QueueStagePart {
  readonly stage: HotelEnquiryStage;
  readonly enquiries: readonly HotelEnquiryStaffView[];
  readonly count: number;
}

type Stages = HotelEnquiryPipelineView["stages"];

/**
 * Every stage with its requests. The pipeline counts a whole stage, so its figure stands only while the list is a stage's
 * whole list too: not for the reader's own requests, nor for those waiting on AMPM, where what has loaded is counted.
 */
function everyPart(
  enquiries: readonly HotelEnquiryStaffView[],
  stages: Stages | undefined,
  { stage: chosen, assignee }: QueueFilter,
): QueueStagePart[] {
  const isWhole = assignee === null && chosen !== "waiting";
  return hotelEnquiryStage.options.map((stage) => {
    const here = enquiries.filter(({ status }) => hotelEnquiryStageOf(status) === stage);
    const counted = isWhole ? (stages?.[stage] ?? 0) : 0;
    return { stage, enquiries: here, count: Math.max(counted, here.length) };
  });
}

/** The desk's columns: every stage AMPM still works on, those with nothing in them too, so that each keeps its place. */
export function queueColumns(
  enquiries: readonly HotelEnquiryStaffView[],
  stages: Stages | undefined,
  filter: QueueFilter,
): QueueStagePart[] {
  return everyPart(enquiries, stages, filter).filter(({ stage }) =>
    HOTEL_ENQUIRY_OPEN_STAGES.includes(stage),
  );
}

/** One under another: only the stages that hold something, and the chosen one alone once there is one. */
export function queueSections(
  enquiries: readonly HotelEnquiryStaffView[],
  stages: Stages | undefined,
  filter: QueueFilter,
): QueueStagePart[] {
  const { stage: chosen } = filter;
  return everyPart(enquiries, stages, filter).filter(
    ({ stage, count }) =>
      count > 0 && (chosen === null || chosen === "waiting" || chosen === stage),
  );
}

/** Whether the desk shows the columns: a stage chosen by itself is one list instead. */
export function isBoardOf({ stage }: QueueFilter): boolean {
  return stage === null || stage === "waiting";
}
