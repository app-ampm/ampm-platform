import type { FailedJob, FailedMessage } from "@ampm/core";

/*
 * What the server does by itself, in the words of somebody who reads that it failed. A job this list doesn't know keeps
 * its own name, made readable.
 */
const JOBS: Readonly<Record<string, string>> = {
  "admin.partitions.maintain": "Making room for the coming months’ records",
  "approvals.reminders": "Reminders of open approvals",
  "backup.media": "Copying the stored files",
  "backup.pgbackrest": "Copying the database",
  "closing.reading_ends": "Closing weddings whose reading time is over",
  "consultancy.booking_milestone.overdue_sweep": "Looking for late booking steps",
  "consultancy.client_reminders": "Reminders of visits and booking steps",
  "crm.demo_arrived": "Handing a new demo to the team",
  "crm.demo_requests.sweep": "Looking at unfinished demo requests",
  "crm.hotel_assistance_demo": "Handing a demo’s request for help to the team",
  "crm.lead.follow_up_reminder": "Reminders to follow up on leads",
  "crm.payment.reconcile": "Comparing payments with Razorpay",
  "crm.subscription.activate": "Starting a plan that was paid",
  "crm.subscription.expiry_sweep": "Ending plans whose time is over",
  "crm.subscription.unpaid_sweep": "Cancelling purchases never paid",
  "demo.restore": "Putting the demo back as it was",
  "guest_messages.reminders": "Reminders to guests",
  "guest_messages.send": "Sending messages to guests",
  "hotel_form.challenges.retire_expired": "Clearing old hotel form codes",
  "hotel_form.digest": "The day’s hotel forms in brief",
  "hotel_form.files.expire": "Clearing files hotels never sent",
  "hotel_form.reminders": "Reminders to hotels about their form",
  "hotels.imports.clear_expired_plans": "Clearing old hotel imports",
  "hotels.rates.freshness": "Looking for hotel rates that are out of date",
  "hotels.search.rebuild": "Renewing the hotel search every day",
  "hotels.search.refresh": "Bringing the hotel search up to date",
  "incidents.go_up": "Passing on incidents nobody took",
  "media.renew_copies": "Making photos lighter",
  "notification.email_delivery_report": "Noting whether an email arrived",
  "notification.forget_sent_words": "Clearing the words of sent messages",
  "notification.push_receipts": "Noting whether phone alerts arrived",
  "notification.sweep": "Looking for messages left waiting",
  "notification.whatsapp_delivery_report": "Noting whether a WhatsApp message arrived",
  "payments.reminders": "Reminders of open invoices",
  "readiness.exceptions_end": "Ending exceptions whose time is up",
  "retention.proposals": "Looking for what was kept long enough",
  "rooms.people_dropped": "Looking for rooms of people who don’t come",
  "rooms.release_reminders": "Reminders of rooms that go back to a hotel",
  "session.reap": "Clearing old sign-ins",
  "system.backup_check": "Looking whether the nightly copies were made",
  "system.disk_check": "Looking at the server’s free space",
  "travel.rides_changed": "Looking for car seats that are no longer right",
  "weddings.left_over_changes": "Looking for large changes left open",
  "weddings.review_change": "Giving out the tasks of a large change",
};

/** "Copying the database"; for a job that is new here, its own name: "crm.new_thing" is "Crm new thing". */
export function jobName(name: string): string {
  const known = JOBS[name];
  if (known) return known;
  const words = name.replace(/[._]+/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export const timesFailed = (times: number): string => (times === 1 ? "Once" : `${times} times`);

/** How a job stands after its last failure; null when nothing is on record. */
export function jobStanding({
  hasWorkedSince,
}: Pick<FailedJob, "hasWorkedSince">): { label: string; tone: "success" | "danger" } | null {
  if (hasWorkedSince === null) return null;
  return hasWorkedSince
    ? { label: "Works again", tone: "success" }
    : { label: "Not yet", tone: "danger" };
}

/** Whom a message was for. */
export function messageFor({ to, recipientType }: Pick<FailedMessage, "to" | "recipientType">) {
  if (to) return to;
  if (recipientType === "guest") return "A guest";
  return recipientType === "external" ? "Somebody without a login" : "An account that is gone";
}

/** How it failed: at the provider after it had gone, or before it ever went. */
export const howItFailed = ({ hadLeft }: Pick<FailedMessage, "hadLeft">): string =>
  hadLeft ? "Came back" : "Never went out";
