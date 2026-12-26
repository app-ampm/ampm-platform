/* What each message about a wedding is called, and when it goes out (Admin-Messages). No fetching. */

/** A message's name on the page, and what sends it. */
export interface MessageMeta {
  readonly name: string;
  readonly when: string;
}

export const WEDDING_MESSAGES: Readonly<Record<string, MessageMeta>> = {
  "wedding.team_joined": {
    name: "Joined a wedding’s team",
    when: "When someone is put on a wedding’s team",
  },
  "wedding.family_joined": {
    name: "Wedding open to the family",
    when: "When a client who signs in already is put on their wedding",
  },
  "wedding.lead_given": {
    name: "Wedding given to you",
    when: "When someone is given a wedding to run",
  },
  "wedding.planning_started": {
    name: "Planning started",
    when: "When you start planning a client’s wedding",
  },
  "wedding.on_hold": {
    name: "Wedding on hold",
    when: "When you put a client’s wedding on hold",
  },
  "wedding.resumed": {
    name: "Wedding under way again",
    when: "When a wedding on hold starts again",
  },
  "wedding.planning_started.team": {
    name: "Planning started, to the team",
    when: "When planning starts on a wedding someone is on",
  },
  "wedding.on_hold.team": {
    name: "Wedding on hold, to the team",
    when: "When a wedding someone is on goes on hold",
  },
  "wedding.resumed.team": {
    name: "Wedding under way again, to the team",
    when: "When a wedding someone is on starts again",
  },
  "wedding.approvals_started.team": {
    name: "Wedding with the client, to the team",
    when: "When a wedding someone is on moves on to the family’s approvals",
  },
  "wedding.getting_ready.team": {
    name: "Wedding getting ready, to the team",
    when: "When the key approvals are in and a wedding someone is on moves on",
  },
  "approval.requested": {
    name: "Answer needed from the family",
    when: "When you share something a wedding’s family must approve",
  },
  "approval.reminder": {
    name: "Reminder to answer",
    when: "Some days before the day you asked a family to answer by",
  },
  "approval.asked_again": {
    name: "Reminder you send",
    when: "When you press Remind on a wedding’s approvals",
  },
  "approval.recorded": {
    name: "Answer written down",
    when: "When you write down an answer someone gave you on a call",
  },
  "approval.settled": {
    name: "Family has answered",
    when: "When one of the family settles it, to the others who were asked",
  },
  "approval.sent": {
    name: "Family asked, to the team",
    when: "When something you shared goes to a family for their answer",
  },
  "budget.answered": {
    name: "Family’s answer on the budget",
    when: "When a family answers about a line of their budget, to whoever asked them",
  },
  "vendor.answered": {
    name: "Family’s answer on a vendor",
    when: "When a family answers about a vendor you sent them, to whoever offered it",
  },
  "vendor.written": {
    name: "Family wrote about a vendor",
    when: "When a family writes about a vendor you sent them, to whoever runs the wedding",
  },
  "design.given": {
    name: "Design given to someone",
    when: "When someone is given a design to work on",
  },
  "design.note": {
    name: "Note on a design",
    when: "When someone leaves the team a note on a design",
  },
  "design.answered": {
    name: "Family’s answer on a design",
    when: "When a family answers about a design, to whoever showed it and whoever works on it",
  },
  "design.written": {
    name: "Family wrote about a design",
    when: "When a family writes about a design you showed them, to whoever works on it",
  },
  "invitation.answered": {
    name: "Family’s answer on an invitation",
    when: "When a family answers about an invitation, to whoever showed it and whoever runs the wedding",
  },
  "menu.answered": {
    name: "Family’s answer on a menu",
    when: "When a family answers about a menu, to whoever showed it and whoever runs the wedding",
  },
  "guest.asked": {
    name: "Guest needs the RSVP team",
    when: "When we can’t find a guest’s invitation, their link has stopped or they write to us, to the wedding’s RSVP team, at most once an hour",
  },
  "guest.given": {
    name: "Guest given to someone",
    when: "When one of the team gives a guest who needs help to somebody else, to that person",
  },
  "rooms.release_near": {
    name: "Rooms go back soon",
    when: "A few days before rooms go back to a hotel, to whoever runs the wedding and the Hotel team",
  },
  "rooms.look_again": {
    name: "Rooms need another look",
    when: "When somebody with a room no longer comes, or somebody else changes a confirmed room, to the wedding’s hospitality team",
  },
  "travel.look_again": {
    name: "Pickup needs another look",
    when: "When somebody with a seat in a car no longer comes, or travels at another time, to the wedding’s hospitality team",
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
  "identity.opened": {
    name: "Identity document opened",
    when: "Each time somebody opens a guest’s identity document, to every Super Admin",
  },
  "guest.replied_late": {
    name: "Reply after the last day",
    when: "When a guest replies after the wedding’s last day to answer, to its RSVP team, at most once an hour",
  },
  "vendor.sent": {
    name: "Vendors sent to the family",
    when: "When you send a family vendors to choose from, however many at once",
  },
  "vendor.reminder": {
    name: "Reminder to choose a vendor",
    when: "When you press Remind them on a wedding’s vendors",
  },
  "vendor.message": {
    name: "Message about a vendor",
    when: "When you write to a family about one of their vendors",
  },
  "file.added": {
    name: "Family sent a file",
    when: "When a family sends you a file, to whoever runs the wedding",
  },
  "file.shared": {
    name: "File shared with the family",
    when: "When you share a file with a family; a few close together go as one",
  },
  "design.message": {
    name: "Message about a design",
    when: "When you write to a family about one of its designs",
  },
  "request.question": {
    name: "Question about a request",
    when: "When you ask a family about something they asked for",
  },
  "request.answered": {
    name: "Request answered",
    when: "When you answer a family, or say yes or no to a change they asked for",
  },
  "request.done": {
    name: "Request done",
    when: "When something a family asked for is done",
  },
  "request.message": {
    name: "Message about a request",
    when: "When you write to a family about something they asked for, without answering it yet",
  },
  "request.written_down": {
    name: "Request written down",
    when: "When you write down what a family asked for on a call",
  },
  "request.given": {
    name: "Request given to someone",
    when: "When someone is given a family’s request to answer",
  },
  "request.note": {
    name: "Note on a request",
    when: "When someone leaves the team a note on a family’s request",
  },
  "request.sent": {
    name: "New request from a family",
    when: "When a family asks for something, to whoever runs the wedding",
  },
  "request.replied": {
    name: "Family wrote back",
    when: "When a family writes about their request, to whoever has it",
  },
  "request.withdrawn": {
    name: "Request taken back",
    when: "When a family takes back something they asked for",
  },
  "task.given": { name: "New task", when: "When someone is given a task" },
  "task.ready": {
    name: "Task can start",
    when: "When what a task was waiting for is done, to whoever does it",
  },
  "task.stuck": {
    name: "Task stuck",
    when: "When a task is marked stuck, to whoever gave it out and whoever runs the wedding",
  },
  "task.comment": {
    name: "Comment on a task",
    when: "When someone writes on a task, to the others on it",
  },
  "payment.invoice_sent": {
    name: "Wedding invoice sent",
    when: "When you send a family an invoice for a milestone",
  },
  "payment.due_soon": {
    name: "Wedding payment due soon",
    when: "Some days before an invoice is due, or when you press Remind",
  },
  "payment.late": {
    name: "Wedding payment late",
    when: "After an invoice’s day has passed, or when you press Remind",
  },
  "payment.received": {
    name: "Wedding payment received",
    when: "When you write down money a family paid",
  },
  "payment.said_paid": {
    name: "A family says it has paid",
    when: "When a family presses “I’ve paid”, to your Finance team",
  },
  "payment.milestone_paid": {
    name: "Milestone paid, to the team",
    when: "When a family has paid all of a milestone, to whoever runs the wedding",
  },
};
