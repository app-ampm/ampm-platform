import type { AnswerReportState, ReportWeddings } from "@ampm/core";

import { FUNNEL_WINDOWS, funnelWindowLabel } from "@/features/sales/lead-funnel";

import type { Choice } from "./choice-switch";

/* What a report can be narrowed to, in words. */

export const WEDDINGS: readonly Choice<ReportWeddings>[] = [
  { value: "current", label: "Under way" },
  { value: "finished", label: "Finished" },
  { value: "all", label: "All" },
];

export const STATES: readonly Choice<AnswerReportState>[] = [
  { value: "all", label: "All" },
  { value: "waiting", label: "Waiting" },
  { value: "late", label: "Late" },
  { value: "answered", label: "Answered" },
];

export const DAYS = FUNNEL_WINDOWS.map((value) => ({ value, label: funnelWindowLabel(value) }));
