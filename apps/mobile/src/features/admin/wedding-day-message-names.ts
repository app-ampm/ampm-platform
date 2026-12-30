import type { MessageMeta } from "./message-meta";

/* What each message about the day of a wedding is called, and when it goes out (Admin-Messages). No fetching. */

export const WEDDING_DAY_MESSAGES: Readonly<Record<string, MessageMeta>> = {
  "wedding.ready.team": {
    name: "Wedding ready, to the team",
    when: "When every confirmed function of a wedding someone is on is ready",
  },
  "wedding.live.team": {
    name: "Wedding live, to the team",
    when: "When a wedding someone is on begins",
  },
  "wedding.not_ready.team": {
    name: "Wedding not ready after all, to the team",
    when: "When someone takes back that a wedding is ready",
  },
  "wedding.not_live.team": {
    name: "Wedding not live after all, to the team",
    when: "When someone takes back that a wedding has begun",
  },
  "readiness.check_stuck": {
    name: "Check is stuck",
    when: "When a check before a function can’t go on, to whoever runs the wedding",
  },
  "readiness.exception_asked": {
    name: "Exception asked for",
    when: "When somebody asks to go live with a check still open, to every Super Admin",
  },
  "readiness.exception_answered": {
    name: "Answer about an exception",
    when: "When a Super Admin allows or refuses an exception, to whoever asked and whoever runs the wedding",
  },
  "readiness.exception_ended": {
    name: "Exception is over",
    when: "When the time of an exception is up or a Super Admin takes it back, to whoever sees to the check and whoever runs the wedding",
  },
  "run_of_show.sent": {
    name: "New run of show",
    when: "When a run of show is sent, to everyone on the wedding who reads it",
  },
  "incidents.reported": {
    name: "Something needs fixing at a wedding",
    when: "When a medium incident is reported, to whoever runs the wedding",
  },
  "incidents.serious": {
    name: "Something serious at a wedding",
    when: "When a high or critical incident is reported, to whoever runs the wedding",
  },
  "incidents.given": {
    name: "An incident is yours to see to",
    when: "When an incident is given to somebody, to them",
  },
  "incidents.went_up": {
    name: "An incident needs you",
    when: "When an incident goes up, to the Super Admins and whoever runs the wedding",
  },
  "incidents.said": {
    name: "There is news of an incident",
    when: "When somebody writes about an incident, to whoever reported it and whoever has it",
  },
  "incidents.fixed": {
    name: "An incident is fixed",
    when: "When an incident is fixed, to whoever reported it and whoever runs the wedding",
  },
  "incidents.reopened": {
    name: "An incident is back",
    when: "When a fixed incident is opened again, to whoever had it and whoever runs the wedding",
  },
  "roster.sent": {
    name: "Your times at a wedding",
    when: "When everyone is sent their times, to those of the wedding’s team for whom something is new",
  },
  "wedding.closing.team": {
    name: "Wedding is over, to the team",
    when: "When somebody starts to close a wedding someone is on",
  },
  "wedding.closed.team": {
    name: "Wedding closed, to the team",
    when: "When a wedding someone is on is closed",
  },
  "wedding.reopened.team": {
    name: "Wedding open again, to the team",
    when: "When a Super Admin opens a closed wedding again, to its team",
  },
  "wedding.feedback_given": {
    name: "Feedback from a family",
    when: "When one of a family says how their wedding was, to those on it who read that",
  },
  "closing.reading_over": {
    name: "A family’s time to read is over",
    when: "To the wedding’s Project Manager once its family no longer opens it, and every 30 days until somebody asks to archive it",
  },
  "closing.archive_asked": {
    name: "Somebody asks to archive a wedding",
    when: "To you when a Project Manager asks, and every 30 days until you answer",
  },
  "closing.archive_refused": {
    name: "Not archived yet",
    when: "When you say not yet, to whoever asked and the wedding’s Project Manager",
  },
  "closing.archived": {
    name: "Wedding archived",
    when: "When you archive a wedding, to whoever asked and its Project Manager",
  },
  "closing.exception_asked": {
    name: "Asked to close with something open",
    when: "When somebody asks to close a wedding with something still open, to every Super Admin",
  },
  "closing.exception_answered": {
    name: "Answer about closing a wedding",
    when: "When a Super Admin answers that, to whoever asked and whoever runs the wedding",
  },
  "closing.exception_ended": {
    name: "Something is to settle after all",
    when: "When a Super Admin takes back that something could stay open, to whoever asked and whoever runs the wedding",
  },
  "final_account.prepared": {
    name: "Final account prepared",
    when: "When a wedding’s final account waits for a yes, to Finance and every Super Admin",
  },
  "final_account.approved": {
    name: "Final account approved",
    when: "When a wedding’s final account is approved, to whoever runs the wedding and whoever prepared it",
  },
  "final_account.returned": {
    name: "Final account sent back",
    when: "When a wedding’s final account goes back, to whoever prepared it and, once it was approved, whoever runs the wedding",
  },
  "final_account.late_bill": {
    name: "Bill after a wedding closed",
    when: "When somebody writes down a supplier’s bill for a closed wedding, to Finance and every Super Admin",
  },
};
