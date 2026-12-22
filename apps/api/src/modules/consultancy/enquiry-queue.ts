import { errors, HOTEL_ENQUIRY_OPEN_STATUSES, HOTEL_ENQUIRY_WAITING_ON_AMPM } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";

type Where = Prisma.HotelEnquiryWhereInput;

/** What the queue is ordered by. */
interface QueueRow {
  readonly id: string;
  readonly submittedAt: Date | null;
  readonly createdAt: Date;
}

/** An order of enquiries by a moment, then by id, and what comes after a given place in it. */
interface QueueOrder {
  readonly orderBy: Prisma.HotelEnquiryOrderByWithRelationInput[];
  readonly momentOf: (row: QueueRow) => Date | null;
  readonly after: (moment: Date | null, id: string) => Where;
}

const justAfter = (moment: Date): Date => new Date(moment.getTime() + 1);

/**
 * One moment as the database holds it: to the microsecond, where it is read to the millisecond. What SQL
 * wrote stands a little after the moment read, so it is never equal to it.
 */
const during = (moment: Date) => ({ gte: moment, lt: justAfter(moment) });

/** By when the client sent it; one without that moment, from before it was kept, comes after the rest. */
const LONGEST_WAIT: QueueOrder = {
  orderBy: [{ submittedAt: { sort: "asc", nulls: "last" } }, { id: "asc" }],
  momentOf: (row) => row.submittedAt,
  after: (submittedAt, id) => {
    if (submittedAt === null) return { submittedAt, id: { gt: id } };
    return {
      OR: [
        { submittedAt: { gte: justAfter(submittedAt) } },
        { submittedAt: during(submittedAt), id: { gt: id } },
        { submittedAt: null },
      ],
    };
  },
};

const NEWEST: QueueOrder = {
  orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  momentOf: (row) => row.createdAt,
  after: (createdAt, id) =>
    createdAt === null
      ? {}
      : {
          OR: [{ createdAt: { lt: createdAt } }, { createdAt: during(createdAt), id: { lt: id } }],
        },
};

const open = [...HOTEL_ENQUIRY_OPEN_STATUSES];
const ours = [...HOTEL_ENQUIRY_WAITING_ON_AMPM];

/**
 * The staff queue, longest wait first (docs/design/festival-night.md §8): what waits on AMPM, then what
 * waits on the hotel or the client, then what is done, newest first. Read as one list by the day it was
 * sent, last year's closed enquiries would stand on top.
 */
const QUEUE_PARTS: readonly { readonly where: Where; readonly order: QueueOrder }[] = [
  { where: { status: { in: ours } }, order: LONGEST_WAIT },
  { where: { status: { in: open, notIn: ours } }, order: LONGEST_WAIT },
  { where: { status: { notIn: open } }, order: NEWEST },
];

interface Place {
  readonly part: number;
  readonly moment: Date | null;
  readonly id: string;
}

const NO_MOMENT = "-";
const CURSOR = /^([0-2])\.(\d{1,15}|-)\.([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i;

/**
 * The cursor is the place itself, not the enquiry that stood there: Prisma's own finds nothing once that
 * enquiry has left the list, and somebody may answer it before the next page is asked for.
 */
const cursorOf = ({ part, moment, id }: Place): string =>
  `${part}.${moment?.getTime() ?? NO_MOMENT}.${id}`;

function placeOf(cursor: string): Place {
  const [, part, moment, id] = CURSOR.exec(cursor) ?? [];
  if (part === undefined || moment === undefined || id === undefined)
    throw errors.validation([{ path: "cursor", message: "Not a cursor this list gave" }]);
  return { part: Number(part), moment: moment === NO_MOMENT ? null : new Date(Number(moment)), id };
}

/** One read of a part of the queue. */
export interface QueueRead extends Pick<QueueOrder, "orderBy"> {
  readonly where: Where;
  readonly take: number;
}

/**
 * One page of the queue, read part by part until it is full.
 *
 *   readQueue(query, ({ where, ...read }) => prisma.hotelEnquiry.findMany({ where: { AND: [scope, where] }, ...read }))
 */
export async function readQueue<Row extends QueueRow>(
  { limit, cursor }: { readonly limit: number; readonly cursor?: string | undefined },
  read: (part: QueueRead) => Promise<readonly Row[]>,
): Promise<{ rows: Row[]; nextCursor: string | null }> {
  const from = cursor === undefined ? null : placeOf(cursor);
  const found: { readonly row: Row; readonly place: Place }[] = [];
  for (const [part, { where, order }] of QUEUE_PARTS.entries()) {
    // One more than the page holds says whether another page follows.
    const take = limit + 1 - found.length;
    if (take === 0 || part < (from?.part ?? 0)) continue;
    const rest = from?.part === part ? order.after(from.moment, from.id) : {};
    const rows = await read({ where: { AND: [where, rest] }, orderBy: order.orderBy, take });
    found.push(
      ...rows.map((row) => ({ row, place: { part, moment: order.momentOf(row), id: row.id } })),
    );
  }
  const page = found.slice(0, limit);
  const last = found.length > limit ? page.at(-1) : undefined;
  return { rows: page.map(({ row }) => row), nextCursor: last ? cursorOf(last.place) : null };
}
