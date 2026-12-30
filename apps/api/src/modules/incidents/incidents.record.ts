import { Injectable } from "@nestjs/common";

import {
  ERASED,
  GuestRecord,
  type GuestErasure,
  type Held,
  type HeldGuest,
  type WeddingErasure,
} from "../../common/guest-record.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { fullName } from "../guests/guest-name.js";
import { RecordPhotos } from "../media/record-photos.service.js";
import { INCIDENT } from "./incident-keys.js";

type Tx = Prisma.TransactionClient;

const WORDS = {
  ...{ id: true, title: true, description: true, resolutionNotes: true, assignedName: true },
  updates: { select: { id: true, toName: true, body: true } },
} as const satisfies Prisma.IncidentSelect;

/** One whose words were not taken off yet: the title of every other says so. */
const NOT_ERASED = { title: { not: ERASED } } as const satisfies Prisma.IncidentWhereInput;

/** Somebody's whole name. A first name alone may be anybody's, or a word: "Rose", "Asha". */
const isWhole = (name: string): boolean => name.includes(" ");

/** Those whose words have one of these names in them. */
const naming = (names: readonly string[]): Prisma.IncidentWhereInput[] =>
  names.flatMap((name) => {
    const says = { contains: name, mode: "insensitive" as const };
    return [
      ...[{ title: says }, { description: says }, { resolutionNotes: says }],
      ...[{ assignedName: says }, { updates: { some: { body: says } } }],
      { updates: { some: { toName: says } } },
    ];
  });

/**
 * A text with these names taken out of it, each as a word of its own.
 *
 * @example
 * withoutNames("Asha Sen fainted", ["Asha Sen"]); // "Erased fainted"
 */
export function withoutNames<T extends string | null>(text: T, names: readonly string[]): T {
  if (text === null) return text;
  const taken = names.reduce<string>((left, name) => {
    const plain = name.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`);
    return left.replaceAll(
      new RegExp(`(?<![\\p{L}\\p{N}])${plain}(?![\\p{L}\\p{N}])`, "giu"),
      ERASED,
    );
  }, text);
  return taken as T;
}

/**
 * What was written of what went wrong (D-448): `incidents` and `incident_updates`. They hang on no guest, and their words
 * may name one. Whoever is erased goes out of the words by name; with a wedding's last guests all the words go, the names
 * and numbers of who helped, and the photos. What is left says what kind it was, how bad, and when.
 */
@Injectable()
export class IncidentsRecord extends GuestRecord {
  constructor(
    private readonly prisma: PrismaService,
    private readonly photos: RecordPhotos,
  ) {
    super();
  }

  async held({ projectId, guestId }: HeldGuest): Promise<Held> {
    const guest = await this.prisma.guest.findFirst({
      where: { id: guestId, projectId, erasedAt: null },
      select: { firstName: true, lastName: true },
    });
    const names = guest ? [fullName(guest)].filter(isWhole) : [];
    if (names.length === 0) return { parts: [] };
    const where = { projectId, deletedAt: null, OR: naming(names) };
    const count = await this.prisma.incident.count({ where });
    return {
      parts: [],
      ...(count > 0 && { apart: ["what our team wrote of something that went wrong"] }),
    };
  }

  async erase({ projectId, people, by }: GuestErasure, tx: Tx): Promise<void> {
    const names = people.map(({ name }) => name).filter(isWhole);
    if (names.length === 0) return;
    const rows = await tx.incident.findMany({
      where: { projectId, OR: naming(names) },
      select: WORDS,
    });
    for (const { id, updates, ...words } of rows) {
      const data = {
        title: withoutNames(words.title, names),
        description: withoutNames(words.description, names),
        resolutionNotes: withoutNames(words.resolutionNotes, names),
        assignedName: withoutNames(words.assignedName, names),
      };
      const isTheirs = data.assignedName !== words.assignedName;
      const phone = isTheirs ? { assignedPhone: null } : {};
      await tx.incident.update({ where: { id }, data: { ...data, ...phone, updatedBy: by } });
      for (const { id: lineId, toName, body } of updates) {
        const said = { toName: withoutNames(toName, names), body: withoutNames(body, names) };
        if (said.toName === toName && said.body === body) continue;
        await tx.incidentUpdate.update({ where: { id: lineId }, data: said });
      }
    }
  }

  override async leftIn(projectId?: string): Promise<readonly string[]> {
    const rows = await this.prisma.incident.findMany({
      where: { ...NOT_ERASED, ...(projectId === undefined ? {} : { projectId }) },
      distinct: ["projectId"],
      select: { projectId: true },
    });
    return rows.map((row) => row.projectId);
  }

  override async eraseLeft({ projectId, by, at }: WeddingErasure, tx: Tx): Promise<number> {
    const rows = await tx.incident.findMany({
      where: { ...NOT_ERASED, projectId },
      select: { id: true },
    });
    const ids = rows.map(({ id }) => id);
    const [these, lines] = [{ id: { in: ids } }, { incidentId: { in: ids } }];
    for (const field of ["description", "resolutionNotes"] as const) {
      const where = { ...these, [field]: { not: null } };
      await tx.incident.updateMany({ where, data: { [field]: ERASED } });
    }
    await tx.incident.updateMany({
      where: { ...these, assignedName: { not: null } },
      data: { assignedName: ERASED, assignedPhone: null },
    });
    await tx.incident.updateMany({ where: these, data: { title: ERASED, updatedBy: by } });
    for (const field of ["toName", "body"] as const) {
      const where = { ...lines, [field]: { not: null } };
      await tx.incidentUpdate.updateMany({ where, data: { [field]: ERASED } });
    }
    await tx.incidentPhoto.updateMany({
      where: { ...lines, deletedAt: null },
      data: { deletedAt: at },
    });
    await this.photos.eraseAll(INCIDENT, ids, by, tx);
    return ids.length;
  }
}
