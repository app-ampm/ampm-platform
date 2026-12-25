import { Inject, Injectable } from "@nestjs/common";
import { errors, isAppError, type DocumentLinkView, type RsvpFileRequest } from "@ampm/core";

import type { ServedFile } from "../../../common/file-response.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { clockTime, isoDay } from "../../../db/stored-times.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { SIGN_IN_KEYS, type SignInKeys } from "../../../identity/sign-in-keys.js";
import { programmeCalendar } from "../../functions/programme-files/programme-calendar.js";
import {
  renderProgramme,
  type ProgrammeOf,
} from "../../functions/programme-files/programme-sheet.js";
import type { ProgrammeFunction } from "../../functions/programme-files/programme-words.js";
import { toClientVenue } from "../../functions/wedding-functions.view.js";
import { STANDING } from "../guest-reach.js";
import { readRsvpFile, RSVP_FILE_TTL_MS, signRsvpFile } from "./rsvp-file-address.js";
import { RsvpSessions, type GuestAtWork } from "./rsvp-sessions.service.js";

/** What a guest is told of a function they come to: when, where and what to wear. */
const DAY = {
  id: true,
  name: true,
  functionDate: true,
  startTime: true,
  endTime: true,
  theme: true,
  dressCode: true,
  status: true,
  hotelVenue: { select: { name: true, hotel: { select: { name: true } } } },
  externalVenue: { select: { name: true, address: true } },
} as const satisfies Prisma.WeddingFunctionSelect;

type DayRow = Prisma.WeddingFunctionGetPayload<{ select: typeof DAY }>;

const NOTHING = "There are no days to keep yet. Call the RSVP team.";

interface AsFile extends Pick<ServedFile, "mimeType" | "fileName"> {
  readonly make: (of: ProgrammeOf, now: Date) => Buffer | Promise<Buffer>;
}

const FILES: Readonly<Record<RsvpFileRequest["as"], AsFile>> = {
  calendar: {
    mimeType: "text/calendar; charset=utf-8",
    fileName: "wedding.ics",
    make: programmeCalendar,
  },
  pdf: { mimeType: "application/pdf", fileName: "programme.pdf", make: renderProgramme },
};

const toDay = ({ functionDate, startTime, endTime, ...row }: DayRow): ProgrammeFunction => ({
  id: row.id,
  name: row.name,
  functionDate: isoDay(functionDate),
  startTime: startTime && clockTime(startTime),
  endTime: endTime && clockTime(endTime),
  venue: toClientVenue(row),
  theme: row.theme,
  dressCode: row.dressCode,
  status: row.status,
  programme: null,
});

/**
 * The days a household comes to, for its calendar or to print (GR-07, D-369): the functions somebody of it said yes to,
 * and when, where and what to wear. How a function goes is the family's to know, so no line of it is here. Nothing is
 * kept: the file is made when it is opened, as things stand then.
 */
@Injectable()
export class RsvpFiles {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: RsvpSessions,
    @Inject(SIGN_IN_KEYS) private readonly keys: SignInKeys,
  ) {}

  /** An address that opens the file for 15 minutes, on whatever opens it. */
  async link(guest: GuestAtWork, { as }: RsvpFileRequest): Promise<DocumentLinkView> {
    if ((await this.days(guest)).length === 0) throw errors.notFound(NOTHING);
    const until = new Date(Date.now() + RSVP_FILE_TTL_MS);
    const name = signRsvpFile({ sessionId: guest.sessionId, as, until }, this.keys.guestLinks);
    return { url: `/rsvp/files/${name}`, expiresAt: until.toISOString() };
  }

  /** The file behind an address; one 404 for whatever is wrong with it (denial equals absence). */
  async open(name: string): Promise<Omit<ServedFile, "cacheControl">> {
    const now = new Date();
    const address = readRsvpFile(name, this.keys.guestLinks, now);
    if (address === null) throw errors.notFound();
    const guest = await this.guestOf(address.sessionId);
    const functions = await this.days(guest);
    if (functions.length === 0) throw errors.notFound();
    const { make, mimeType, fileName } = FILES[address.as];
    const wedding = guest.link.project.name;
    return { bytes: await make({ wedding, functions }, now), mimeType, fileName };
  }

  private async guestOf(sessionId: string): Promise<GuestAtWork> {
    try {
      return await this.sessions.resume(sessionId);
    } catch (error) {
      throw isAppError(error) ? errors.notFound() : error;
    }
  }

  /** The functions somebody of the household comes to, the soonest first. */
  private async days({ projectId, householdId }: GuestAtWork): Promise<ProgrammeFunction[]> {
    const guest = { familyGroupId: householdId, deletedAt: null };
    const comes = { status: "attending", isInvited: true, deletedAt: null, guest } as const;
    const rows = await this.prisma.weddingFunction.findMany({
      where: { projectId, ...STANDING, attendance: { some: comes } },
      orderBy: [
        { functionDate: "asc" },
        { startTime: { sort: "asc", nulls: "last" } },
        { id: "asc" },
      ],
      select: DAY,
    });
    return rows.map(toDay);
  }
}
