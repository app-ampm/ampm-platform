import { describe, expect, it } from "vitest";

import { NOTIFICATION_TOPICS } from "../notification/topics";
import { noticeEmailPath } from "./notice-emails";
import { DEFAULT_NOTIFICATION_TEMPLATES } from "./notification-templates";
import { STAFF_NOTICES, STAFF_NOTICE_TEMPLATES } from "./staff-notices";

/** The disk check sends three messages under one event type (D-177). */
const DISK = ["system.disk_low", "system.disk_critical", "system.disk_recovered"];

describe("staff notices (D-250, D-253)", () => {
  it("have words for every event the team is told of", () => {
    const events = NOTIFICATION_TOPICS.filter(
      (topic) => topic.audiences.includes("staff") && topic.key !== "account",
    )
      .flatMap((topic) => topic.eventTypes)
      .flatMap((event) => (event === "system.disk_space" ? DISK : [event]));
    expect(Object.keys(STAFF_NOTICES).sort()).toEqual([...events].sort());
  });

  it("have an email for each that says it goes by email, from here or from its sender", () => {
    for (const [key, notice] of Object.entries(STAFF_NOTICES)) {
      const hasEmail = DEFAULT_NOTIFICATION_TEMPLATES[key]?.email !== undefined;
      expect(hasEmail, key).toBe(notice.email !== "none");
      expect(noticeEmailPath(key, "id-1") !== null, key).toBe(notice.email === "beside");
    }
  });

  it("leave every email switch the team has with something to send", () => {
    const offered = NOTIFICATION_TOPICS.filter(
      (topic) =>
        topic.audiences.includes("staff") &&
        topic.key !== "account" &&
        topic.channels.includes("email"),
    );
    for (const topic of offered) {
      const emailed = topic.eventTypes
        .flatMap((event) => (event === "system.disk_space" ? DISK : [event]))
        .filter((key) => DEFAULT_NOTIFICATION_TEMPLATES[key]?.email);
      expect(emailed.length, topic.key).toBeGreaterThan(0);
    }
  });

  it("carry only the person's name and the link, and keep the push wording", () => {
    for (const [key, { email }] of Object.entries(STAFF_NOTICE_TEMPLATES)) {
      const placeholders = `${email?.subject}${email?.text}${email?.html}`.match(/\{\{\w+\}\}/g);
      expect([...new Set(placeholders)].sort(), key).toEqual(["{{link}}", "{{name}}"]);
    }
    expect(DEFAULT_NOTIFICATION_TEMPLATES["enquiry.submitted"]?.push).toBeDefined();
  });

  it("link to what they are about, or to the inbox when that has no screen", () => {
    expect(noticeEmailPath("enquiry.submitted", "e-1")).toBe("/enquiries/e-1");
    expect(noticeEmailPath("wedding.lead_given", "w-1")).toBe("/weddings/w-1");
    expect(noticeEmailPath("vendor.answered", "w-1")).toBe("/weddings/w-1/vendors");
    expect(noticeEmailPath("vendor.written", "w-1")).toBe("/weddings/w-1/vendors");
    expect(noticeEmailPath("vendor.contract_signed", "w-1")).toBe("/weddings/w-1/vendors");
    expect(noticeEmailPath("design.written", "w-1")).toBe("/weddings/w-1/designs");
    expect(noticeEmailPath("design.given", "w-1")).toBe("/weddings/w-1/designs");
    expect(noticeEmailPath("invitation.answered", "w-1")).toBe("/weddings/w-1/invitations");
    expect(noticeEmailPath("menu.answered", "w-1")).toBe("/weddings/w-1/menus");
    expect(noticeEmailPath("rooms.release_near", "w-1")).toBe("/weddings/w-1/rooms");
    expect(noticeEmailPath("rooms.look_again", "w-1")).toBe("/guests/rooms?wedding=w-1");
    expect(noticeEmailPath("travel.look_again", "w-1")).toBe("/guests/travel?wedding=w-1");
    expect(noticeEmailPath("readiness.exception_asked", "w-1")).toBe("/weddings/w-1/readiness");
    expect(noticeEmailPath("roster.sent", "w-1")).toBe("/weddings/w-1/roster");
    expect(noticeEmailPath("final_account.prepared", "w-1")).toBe("/weddings/w-1/closing");
    expect(noticeEmailPath("incidents.serious", "w-1")).toBe("/weddings/w-1/incidents");
    expect(noticeEmailPath("run_of_show.sent", "w-1")).toBe("/weddings/w-1/run-of-show");
    expect(noticeEmailPath("guest.asked", "w-1")).toBe("/guests/help?wedding=w-1");
    expect(noticeEmailPath("guest.replied_late", "w-1")).toBe("/guests?wedding=w-1");
    expect(noticeEmailPath("identity.opened", "w-1")).toBeNull();
    expect(noticeEmailPath("task.given", "t-1")).toBe("/tasks/t-1");
    expect(noticeEmailPath("request.sent", "r-1")).toBe("/weddings/requests/r-1");
    expect(noticeEmailPath("subscription.activated.sales", "a-1")).toBe("/leads/accounts/a-1");
    expect(noticeEmailPath("consultancy.milestone_overdue", "m-1")).toBe("/enquiries");
    expect(noticeEmailPath("system.hotel_form_sms_cap", null)).toBe("/account/notifications");
    expect(noticeEmailPath("system.keys_changed", "k-1")).toBe("/admin/audit");
    expect(noticeEmailPath("system.super_admin_added", "u-1")).toBe("/admin/audit");
    expect(noticeEmailPath("system.super_admin_sign_in", "u-1")).toBe("/admin/audit");
    expect(noticeEmailPath("system.update_started", "j-1")).toBe("/admin/audit");
    expect(noticeEmailPath("crm.demo_contact", "l-1")).toBeNull();
    expect(noticeEmailPath("constructor.nothing", null)).toBeNull();
  });
});
