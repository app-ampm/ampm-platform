/*
 * The switches (`feature.flags`) for the team's new menu and look (docs/planning/team-dashboard-plan.md). Absent or
 * false, everyone keeps the menu they have. Clients, demo visitors and hotels never hear of either.
 */

/** On for the whole team; also the one name the app hears, whichever switch gave it. */
export const TEAM_LOOK_FEATURE = "team_look";

/** On for Super Admins alone, so AMPM can try the new look on the live app before the team has it. */
export const TEAM_LOOK_TRIAL = "team_look_trial";
