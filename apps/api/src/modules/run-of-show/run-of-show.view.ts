import { z } from "zod";
import { sentCue, type Cue, type SentCue, type SentRunOfShow } from "@ampm/core";

import { holderOf } from "../../common/day-holder.js";
import type { CueRow } from "./cues.repository.js";
import type { SheetRow } from "./sheets.repository.js";

/** A stored cue as the crew is sent it: what is planned, and nothing of the night. */
export const toSentCue = (row: CueRow): SentCue => ({
  id: row.id,
  title: row.cue,
  startsAt: row.plannedStart.toISOString(),
  endsAt: row.plannedEnd?.toISOString() ?? null,
  notes: row.notes,
  caller: holderOf(row),
  vendor:
    row.vendorAssignmentId && row.assignment
      ? { optionId: row.vendorAssignmentId, name: row.assignment.vendor.name }
      : null,
});

/** One cue of the sheet for whoever works on it. */
export const toCue = (row: CueRow): Cue => ({
  ...toSentCue(row),
  status: row.status,
  startedAt: row.actualStart?.toISOString() ?? null,
  endedAt: row.actualEnd?.toISOString() ?? null,
  skipReason: row.skipReason,
  version: row.version,
});

const storedCues = z.array(sentCue);

/** A version as it was sent. */
export const toSent = (row: SheetRow): SentRunOfShow => ({
  version: row.version,
  sentAt: row.sentAt.toISOString(),
  sentBy: row.sender?.name ?? null,
  cues: storedCues.parse(row.cues),
});
