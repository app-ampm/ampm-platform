import { pushHref } from "./push-href";

const ID = "0192f0c1-0000-7000-8000-000000000009";

describe("pushHref", () => {
  it.each([
    ["enquiry.status_changed", "hotel_enquiry", `/portal/requests/${ID}`],
    ["proposal.comment_from_ampm", "hotel_proposal", `/portal/proposals/${ID}`],
    ["agreement.sent", "service_agreement", "/portal/plan"],
    ["chat.message", "conversation", `/portal/chat/${ID}`],
    ["request.question", "client_request", `/portal/wedding/requests/${ID}`],
    ["payment.invoice_sent", "payment_milestone", `/portal/wedding/payments/${ID}`],
    ["vendor.sent", "wedding_project", `/portal/wedding/vendors?wedding=${ID}`],
    ["vendor.message", "vendor_assignment", `/portal/wedding/vendors/${ID}`],
    ["design.message", "design_item", `/portal/wedding/designs/${ID}`],
    ["file.shared", "wedding_project", `/portal/wedding/files?wedding=${ID}`],
    ["subscription.activated", "subscription", "/hotels"],
    ["subscription.expiring", "subscription", "/portal/plan"],
  ])("opens a client's %s", (templateKey, entityType, href) => {
    expect(pushHref({ templateKey, entityType, entityId: ID }, "client")).toBe(href);
  });

  it("opens a demo prospect's as a client's", () => {
    expect(pushHref({ templateKey: "chat.message", entityId: ID }, "demo")).toBe(
      `/portal/chat/${ID}`,
    );
  });

  it.each([
    ["enquiry.submitted", "hotel_enquiry", `/enquiries/${ID}`],
    ["proposal.comment_from_client", "hotel_enquiry", `/enquiries/${ID}`],
    ["crm.follow_up_due", "lead", `/leads/${ID}`],
    ["wedding.lead_given", "wedding_project", `/weddings/${ID}`],
    ["budget.answered", "wedding_project", `/weddings/${ID}/budget`],
    ["vendor.answered", "wedding_project", `/weddings/${ID}/vendors`],
    ["vendor.written", "wedding_project", `/weddings/${ID}/vendors`],
    ["design.given", "wedding_project", `/weddings/${ID}/designs`],
    ["design.note", "wedding_project", `/weddings/${ID}/designs`],
    ["design.answered", "wedding_project", `/weddings/${ID}/designs`],
    ["design.written", "wedding_project", `/weddings/${ID}/designs`],
    ["invitation.answered", "wedding_project", `/weddings/${ID}/invitations`],
    ["menu.answered", "wedding_project", `/weddings/${ID}/menus`],
    ["rooms.release_near", "wedding_project", `/weddings/${ID}/rooms`],
    ["rooms.look_again", "wedding_project", `/guests/rooms?wedding=${ID}`],
    ["travel.look_again", "wedding_project", `/guests/travel?wedding=${ID}`],
    ["readiness.exception_asked", "wedding_project", `/weddings/${ID}/readiness`],
    ["roster.sent", "wedding_project", `/weddings/${ID}/roster`],
    ["final_account.prepared", "wedding_project", `/weddings/${ID}/closing`],
    ["wedding.closing.team", "wedding_project", `/weddings/${ID}/closing`],
    ["closing.exception_asked", "wedding_project", `/weddings/${ID}/closing`],
    ["wedding.closed.team", "wedding_project", `/weddings/${ID}/closing`],
    ["closing.archive_asked", "wedding_project", `/weddings/${ID}/closing`],
    ["wedding.feedback_given", "wedding_project", `/weddings/${ID}/closing`],
    ["wedding.reopened.team", "wedding_project", `/weddings/${ID}/closing`],
    ["incidents.went_up", "wedding_project", `/weddings/${ID}/incidents`],
    ["run_of_show.sent", "wedding_project", `/weddings/${ID}/run-of-show`],
    ["guest.asked", "wedding_project", `/guests/help?wedding=${ID}`],
    ["identity.opened", "wedding_project", "/admin/audit"],
    ["guest.replied_late", "wedding_project", `/guests?wedding=${ID}`],
    ["file.added", "wedding_project", `/weddings/${ID}/files`],
    ["payment.milestone_paid", "wedding_project", `/weddings/${ID}/payments`],
    ["payment.said_paid", "wedding_project", `/weddings/${ID}/payments`],
    ["request.sent", "client_request", `/weddings/requests/${ID}`],
    ["task.given", "task", `/tasks/${ID}`],
  ])("opens the team's %s", (templateKey, entityType, href) => {
    expect(pushHref({ templateKey, entityType, entityId: ID }, "staff")).toBe(href);
  });

  it.each([
    ["nothing", null],
    ["another app's data", { url: "https://example.com" }],
    ["an id that is not one", { templateKey: "x", entityType: "lead", entityId: "../admin" }],
    ["a subject with no screen", { templateKey: "x", entityType: "payment", entityId: ID }],
  ])("opens nothing for %s", (_name, tapped) => {
    expect(pushHref(tapped, "staff")).toBeNull();
  });
});
