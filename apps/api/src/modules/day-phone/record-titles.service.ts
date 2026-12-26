import { Injectable } from "@nestjs/common";
import type { PhoneChangeKind } from "@ampm/core";

import { WeddingFunctionsRepository } from "../functions/wedding-functions.repository.js";
import { IncidentsRepository } from "../incidents/incidents.repository.js";
import { ChecksRepository } from "../readiness/checks.repository.js";
import { ShiftsRepository } from "../roster/shifts.repository.js";
import { CuesRepository } from "../run-of-show/cues.repository.js";
import { TasksRepository } from "../tasks/tasks.repository.js";
import { TravelRepository } from "../travel/travel.repository.js";

interface Titles {
  titles(projectId: string, ids: readonly string[]): Promise<{ id: string; title: string }[]>;
}
/** A change, as far as what it is of goes. */
export interface OfRecord {
  readonly kind: PhoneChangeKind;
  readonly recordId: string;
}

/** What the records are called that phones' changes were of (D-415), each asked of the module that has it. */
@Injectable()
export class RecordTitles {
  private readonly by: Readonly<Record<PhoneChangeKind, Titles>>;

  constructor(
    checks: ChecksRepository,
    cues: CuesRepository,
    shifts: ShiftsRepository,
    incidents: IncidentsRepository,
    tasks: TasksRepository,
    travel: TravelRepository,
    functions: WeddingFunctionsRepository,
  ) {
    this.by = {
      ...{ check_mark: checks, cue_move: cues, cues_shift: cues },
      ...{ shift_move: shifts, task_move: tasks, arrival_mark: travel, guests_in: functions },
      ...{ incident_report: incidents, incident_note: incidents },
      ...{ incident_move: incidents, incident_give: incidents },
    };
  }

  /** By the record's id; one that is gone has none. */
  async of(projectId: string, records: readonly OfRecord[]): Promise<ReadonlyMap<string, string>> {
    const idsBy = new Map<Titles, Set<string>>();
    for (const { kind, recordId } of records) {
      const ids = idsBy.get(this.by[kind]) ?? new Set();
      idsBy.set(this.by[kind], ids.add(recordId));
    }
    const found = await Promise.all(
      [...idsBy].map(([module, ids]) => module.titles(projectId, [...ids])),
    );
    return new Map(found.flat().map(({ id, title }) => [id, title]));
  }
}
