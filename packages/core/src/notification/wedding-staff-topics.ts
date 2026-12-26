import { WEDDINGS_FEATURE } from "../features";
import { GUESTS_FEATURE } from "../guests-feature";
import { WEDDING_DAY_FEATURE } from "../wedding-day-feature";
import { STAFF_PUSHED_CHANNELS, type NotificationTopic } from "./topic";

/** The team's topics about the weddings it runs, each offered while its part of AMPM is on. */
export const WEDDING_STAFF_TOPICS: readonly NotificationTopic[] = [
  {
    key: "weddings",
    audiences: ["staff"],
    label: "Weddings",
    description:
      "When you join a wedding or are given one to run, when one of yours starts, goes on hold or resumes, when you ask a family for their answer or they give it on their budget, a vendor, a design or an invitation, when a design is yours to work on or a colleague leaves a note on one, when they write about a vendor or a design or send a file, when a vendor’s contract is signed, when a family pays a milestone or says it has, and when a family’s request is new, yours to answer or has something to read.",
    eventTypes: [
      "wedding.team_joined",
      "wedding.lead_given",
      "wedding.planning_started.team",
      "wedding.on_hold.team",
      "wedding.resumed.team",
      "wedding.approvals_started.team",
      "wedding.getting_ready.team",
      "approval.sent",
      "budget.answered",
      "vendor.answered",
      "vendor.written",
      "vendor.contract_signed",
      "design.given",
      "design.note",
      "design.answered",
      "design.written",
      "invitation.answered",
      "file.added",
      "payment.milestone_paid",
      "payment.said_paid",
      "request.sent",
      "request.replied",
      "request.withdrawn",
      "request.given",
      "request.note",
    ],
    channels: STAFF_PUSHED_CHANNELS,
    mandatory: false,
    feature: WEDDINGS_FEATURE,
  },
  {
    key: "guests",
    audiences: ["staff"],
    label: "Guests",
    description:
      "When a guest of one of your weddings needs you: we could not find their invitation, their link has stopped working, their reply has to change, or it came after the last day. Also when one of them is given to you, when a family answers about a menu you showed them, when rooms go back to a hotel soon, and when somebody with a room or a seat in a car no longer comes, or travels at another time.",
    eventTypes: [
      "guest.asked",
      "guest.given",
      "guest.replied_late",
      "menu.answered",
      "rooms.release_near",
      "rooms.look_again",
      "travel.look_again",
    ],
    channels: STAFF_PUSHED_CHANNELS,
    mandatory: false,
    feature: GUESTS_FEATURE,
  },
  {
    key: "identity_documents",
    audiences: ["staff"],
    label: "Identity documents",
    description:
      "When somebody opens a guest’s identity document. Only the Super Admin is told, each time.",
    eventTypes: ["identity.opened"],
    channels: ["in_app", "push"],
    mandatory: true,
    feature: GUESTS_FEATURE,
  },
  {
    key: "wedding_day",
    audiences: ["staff"],
    label: "The wedding day",
    description:
      "When a check before a function is stuck, when somebody asks to go live without one, when that is answered, when its time is over, when there is a new run of show, and when your own times are sent.",
    eventTypes: [
      "readiness.check_stuck",
      "readiness.exception_asked",
      "readiness.exception_answered",
      "readiness.exception_ended",
      "run_of_show.sent",
      "roster.sent",
    ],
    channels: STAFF_PUSHED_CHANNELS,
    mandatory: false,
    feature: WEDDING_DAY_FEATURE,
  },
  {
    key: "incidents",
    audiences: ["staff"],
    label: "Incidents at a wedding",
    description:
      "When something needs fixing at a wedding you run, when one is given to you, when one goes up to the Super Admins, and when there is news of one you reported or have.",
    eventTypes: [
      "incidents.reported",
      "incidents.serious",
      "incidents.given",
      "incidents.went_up",
      "incidents.said",
      "incidents.fixed",
      "incidents.reopened",
    ],
    channels: STAFF_PUSHED_CHANNELS,
    mandatory: false,
    feature: WEDDING_DAY_FEATURE,
  },
  {
    key: "tasks",
    audiences: ["staff"],
    label: "Tasks",
    description:
      "When you are given a task or one of yours can start, when one you gave out is stuck, and when someone writes on one.",
    eventTypes: ["task.given", "task.ready", "task.stuck", "task.comment"],
    channels: STAFF_PUSHED_CHANNELS,
    mandatory: false,
    feature: WEDDINGS_FEATURE,
  },
];
