import type { TeamSeat } from "./wedding-team.repository.js";

/**
 * Who of a wedding's team hears of something that is one role's to put right: those on the team who hold it, or whoever
 * runs the wedding while nobody does.
 *
 * @example
 * whoHears(await records.teamsOf([projectId]), await staff.ids(["HL"]));
 */
export function whoHears(seats: readonly TeamSeat[], holders: readonly string[]): string[] {
  const theirs = seats.filter(({ id }) => holders.includes(id));
  const heard = theirs.length > 0 ? theirs : seats.filter(({ isLead }) => isLead);
  return [...new Set(heard.map(({ id }) => id))];
}
