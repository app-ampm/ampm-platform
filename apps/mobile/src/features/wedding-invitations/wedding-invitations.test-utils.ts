import type {
  InvitationDetail,
  InvitationListItem,
  InvitationVersion,
  MeResponse,
} from "@ampm/core";
import { currentVersionOf } from "@ampm/policy";

import { ok, type Route } from "../../test/api";
import {
  AGREED as AGREED_DESIGN,
  CHITRA,
  listed as listedDesign,
  pictureFixture,
  WITH_FAMILY as SHOWN_DESIGN,
} from "../wedding-designs/wedding-designs.test-utils";
import { WEDDING_ID, weddingsApi, type WeddingsApi } from "../weddings/weddings.test-utils";

/*
 * Test helpers for what a wedding's guests will be sent (D-338): a suite with the family, a save the date they agreed to,
 * one only the team sees, one nobody has written and one put away, with the API that answers for them. Tests only;
 * every name is made up.
 */

const id = (suffix: string): string => `018f0000-0000-7000-8000-00000038${suffix}`;

export const INVITATIONS = `/projects-admin/weddings/${WEDDING_ID}/invitations`;
const RHEA = { id: id("0202"), name: "Rhea Sharma" };
export const NEW_ID = id("0003");
export const STARTED_ID = id("0103");
const NOTED_AT = "2026-11-05T06:30:00.000Z";

export const FOR_ALL = [{ side: "both", text: "Join us in Udaipur in January." }] as const;
export const EACH_SIDE = [
  { side: "bride", text: "The Sharmas invite you." },
  { side: "groom", text: "The Mehtas invite you." },
] as const;

/** A draft with words for everyone and one picture, unless told otherwise. */
export const versionFixture = (overrides: Partial<InvitationVersion> = {}): InvitationVersion => ({
  id: id("0101"),
  versionNumber: 1,
  status: "draft",
  summary: "Gold foil on ivory.",
  shared: null,
  approvalId: null,
  answerBy: null,
  answer: null,
  words: [...FOR_ALL],
  pictures: [pictureFixture({ caption: "The front of the card" })],
  updatedAt: NOTED_AT,
  ...overrides,
});

const shownOn = (at: string): Partial<InvitationVersion> => ({
  shared: { at, by: CHITRA },
  approvalId: id("0401"),
  answerBy: "2026-11-13",
});
export const answered = (
  status: InvitationVersion["status"],
  comment: string | null = null,
): Partial<InvitationVersion> => ({
  ...shownOn("2026-11-01T06:30:00.000Z"),
  status,
  answer: { at: "2026-11-04T06:30:00.000Z", by: RHEA, comment },
});
export const WAITING_VERSION = versionFixture({
  ...shownOn("2026-11-06T04:30:00.000Z"),
  id: id("0102"),
  versionNumber: 2,
  status: "shared",
  words: [...EACH_SIDE],
});
/** What the family said of the version before it. */
export const CHANGES_ASKED = versionFixture(answered("superseded", "Lakshmi has a k"));

export const invitationFixture = (overrides: Partial<InvitationDetail> = {}): InvitationDetail => ({
  id: id("0001"),
  title: "Invitation suite",
  type: "invitation",
  channels: ["whatsapp", "print"],
  design: { id: AGREED_DESIGN.id, title: AGREED_DESIGN.title, isAgreed: true },
  status: "review",
  isShownToFamily: true,
  updatedAt: NOTED_AT,
  versions: [WAITING_VERSION, CHANGES_ASKED],
  ...overrides,
});

export const WITH_FAMILY = invitationFixture();
export const AGREED = invitationFixture({
  id: id("0002"),
  title: "Save the date",
  type: "save_the_date",
  channels: ["whatsapp"],
  design: null,
  status: "approved",
  versions: [versionFixture({ ...answered("approved"), summary: null })],
});
export const DRAFTED = invitationFixture({
  id: id("0004"),
  title: "Sangeet card",
  design: null,
  status: "draft",
  isShownToFamily: false,
  versions: [versionFixture()],
});
export const NOT_WRITTEN = invitationFixture({
  id: id("0005"),
  title: "A week to go",
  type: "reminder",
  design: null,
  status: "draft",
  isShownToFamily: false,
  versions: [],
});
export const AWAY = invitationFixture({
  id: id("0006"),
  title: "The first card",
  design: null,
  status: "closed",
  isShownToFamily: false,
  versions: [versionFixture({ ...answered("withdrawn"), answer: null })],
});
export const EVERY = [WITH_FAMILY, AGREED, DRAFTED, NOT_WRITTEN, AWAY] as const;

/** An invitation as the list shows it. */
export function listed({ versions, ...invitation }: InvitationDetail): InvitationListItem {
  const newest = currentVersionOf(versions);
  if (!newest) return { ...invitation, current: null };
  const { pictures, words: _words, updatedAt: _at, ...version } = newest;
  const first = pictures[0];
  const cover = first ? { thumbnailUrl: first.thumbnailUrl, webUrl: first.webUrl } : null;
  return { ...invitation, current: { ...version, cover } };
}

/** What each write on a version answers with: the invitation as it stood, and a picture where one is taken off. */
const versionRoutes = (
  invitation: InvitationDetail,
  { id: versionId, pictures }: InvitationVersion,
): [string, Route][] => {
  const own = `${INVITATIONS}/${invitation.id}/versions/${versionId}`;
  return [
    ...["", "/share", "/withdraw"].map((path): [string, Route] => [
      `${own}${path}`,
      () => ok(invitation),
    ]),
    ...pictures.map((picture): [string, Route] => [
      `${own}/pictures/${picture.id}`,
      (init) => ok(init?.method === "DELETE" ? { id: picture.id } : picture),
    ]),
  ];
};

/** The API for a wedding's invitations: a new one has no version, and a started version is its next. */
export function invitationsApi(
  me: MeResponse,
  invitations: readonly InvitationDetail[] = EVERY,
  routes: Readonly<Record<string, Route>> = {},
): WeddingsApi {
  const ofInvitation = (invitation: InvitationDetail): [string, Route][] => {
    const own = `${INVITATIONS}/${invitation.id}`;
    const next = Math.max(0, ...invitation.versions.map((each) => each.versionNumber)) + 1;
    const started = versionFixture({ id: STARTED_ID, versionNumber: next, pictures: [] });
    return [
      [own, (init) => ok(init?.method === "DELETE" ? { id: invitation.id } : invitation)],
      [`${own}/close`, () => ok({ ...invitation, status: "closed" })],
      [`${own}/reopen`, () => ok({ ...invitation, status: "draft" })],
      [`${own}/versions`, () => ok({ ...invitation, versions: [started, ...invitation.versions] })],
      ...invitation.versions.flatMap((version) => versionRoutes(invitation, version)),
    ];
  };
  return weddingsApi(me, {
    [INVITATIONS]: (init) =>
      ok(
        init?.method === "POST"
          ? invitationFixture({ id: NEW_ID, versions: [] })
          : { items: invitations.map(listed) },
      ),
    [`/projects-admin/weddings/${WEDDING_ID}/designs`]: () =>
      ok({ items: [SHOWN_DESIGN, AGREED_DESIGN].map(listedDesign) }),
    ...Object.fromEntries(invitations.flatMap(ofInvitation)),
    ...routes,
  });
}
