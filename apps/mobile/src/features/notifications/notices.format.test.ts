import { noticeEmailPath, STAFF_NOTICES } from "@ampm/core";

import { ENQUIRY_ID, notice } from "./notifications.fixtures";
import { groupNotices, howManyNew, isUnread, noticeCopy, noticeTime } from "./notices.format";

describe("noticeCopy", () => {
  it("opens the enquiry a status change is about", () => {
    expect(noticeCopy(notice())).toEqual({
      title: "News about your enquiry",
      body: "Open it to see where it stands.",
      href: `/portal/requests/${ENQUIRY_ID}`,
    });
  });

  it("leads an agreement to the plan page, where it is accepted, and a plan notice to discovery or home", () => {
    const agreement = notice({ templateKey: "agreement.sent", entityType: "service_agreement" });
    expect(noticeCopy(agreement).href).toBe("/portal/plan");
    expect(noticeCopy(notice({ templateKey: "subscription.activated" })).href).toBe("/hotels");
    expect(noticeCopy(notice({ templateKey: "subscription.expiring" })).title).toBe(
      "Your plan ends soon",
    );
    expect(noticeCopy(notice({ templateKey: "subscription.expired" })).href).toBe("/portal/plan");
    expect(noticeCopy(notice({ templateKey: "subscription.suspended" })).title).toBe(
      "Your plan is paused",
    );
    expect(noticeCopy(notice({ templateKey: "subscription.resumed" })).href).toBe("/hotels");
    expect(noticeCopy(notice({ templateKey: "subscription.cancelled" })).href).toBe("/portal/plan");
    const extended = noticeCopy(notice({ templateKey: "subscription.extended" }));
    expect(extended).toMatchObject({ title: "Your plan was extended", href: "/portal/plan" });
  });

  it("opens the proposal AMPM commented on (D-228)", () => {
    const commented = notice({
      templateKey: "proposal.comment_from_ampm",
      entityType: "hotel_proposal",
      entityId: "018f0000-0000-7000-8000-0000000000c1",
    });
    expect(noticeCopy(commented)).toMatchObject({
      title: "AMPM commented on your proposal",
      href: "/portal/proposals/018f0000-0000-7000-8000-0000000000c1",
    });
  });

  it.each([
    "request.question",
    "request.answered",
    "request.done",
    "request.message",
    "request.written_down",
  ])("opens the request a %s is about (D-320)", (templateKey) => {
    const about = { templateKey, entityType: "client_request", entityId: ENQUIRY_ID };
    expect(noticeCopy(notice(about)).href).toBe(`/portal/wedding/requests/${ENQUIRY_ID}`);
  });

  it.each(["invoice_sent", "invoice_paid", "due_soon", "late", "received"])(
    "opens the payment a payment.%s is about, as the email beside it does (D-325)",
    (what) => {
      const templateKey = `payment.${what}`;
      const { href, title } = noticeCopy(notice({ templateKey, entityId: ENQUIRY_ID }));
      expect(href).toBe(`/portal/wedding/payments/${ENQUIRY_ID}`);
      expect(href).toBe(noticeEmailPath(templateKey, ENQUIRY_ID));
      expect(title).not.toBe("A notice from AMPM");
    },
  );

  it.each([
    ["sent", `/portal/wedding/vendors?wedding=${ENQUIRY_ID}`],
    ["reminder", `/portal/wedding/vendors?wedding=${ENQUIRY_ID}`],
    ["message", `/portal/wedding/vendors/${ENQUIRY_ID}`],
  ])(
    "opens the vendors a vendor.%s is about, as the email beside it does (D-333)",
    (what, page) => {
      const templateKey = `vendor.${what}`;
      const { href, title } = noticeCopy(notice({ templateKey, entityId: ENQUIRY_ID }));
      expect(href).toBe(page);
      expect(href).toBe(noticeEmailPath(templateKey, ENQUIRY_ID));
      expect(title).not.toBe("A notice from AMPM");
      expect(noticeCopy(notice({ templateKey, entityId: null })).href).toBe(
        "/portal/wedding/vendors",
      );
    },
  );

  it("opens the design AMPM wrote about, and says no more of it (D-337)", () => {
    const templateKey = "design.message";
    const about = notice({ templateKey, entityType: "design_item", entityId: ENQUIRY_ID });
    const { title, href } = noticeCopy(about);
    expect(title).toBe("AMPM wrote to you about a design");
    expect(href).toBe(`/portal/wedding/designs/${ENQUIRY_ID}`);
  });

  it("opens their files when AMPM shares one, and names none (D-339)", () => {
    const templateKey = "file.shared";
    const about = notice({ templateKey, entityType: "wedding_project", entityId: ENQUIRY_ID });
    expect(noticeCopy(about)).toMatchObject({
      title: "AMPM shared a file with you",
      href: `/portal/wedding/files?wedding=${ENQUIRY_ID}`,
    });
  });

  it.each(["requested", "reminder", "recorded", "settled"])(
    "opens what an approval.%s is about where it is read, as the email beside it does (D-322)",
    (what) => {
      const templateKey = `approval.${what}`;
      const opens = (entityType: string) =>
        noticeCopy(notice({ templateKey, entityType, entityId: ENQUIRY_ID })).href;
      expect(opens("hotel_proposal")).toBe(`/portal/proposals/${ENQUIRY_ID}`);
      expect(opens("budget_line")).toBe("/portal/approvals");
      for (const type of ["hotel_proposal", "budget_line", "wedding_project"]) {
        expect(opens(type)).toBe(noticeEmailPath(templateKey, ENQUIRY_ID, type));
      }
    },
  );

  it("opens the enquiry AMPM opened for the client (D-229)", () => {
    const opened = notice({
      templateKey: "enquiry.opened_for_you",
      entityType: "hotel_enquiry",
      entityId: "018f0000-0000-7000-8000-0000000000e1",
    });
    expect(noticeCopy(opened)).toMatchObject({
      title: "AMPM asked a hotel for you",
      href: "/portal/requests/018f0000-0000-7000-8000-0000000000e1",
    });
  });

  it("opens a shared proposal and a confirmed booking (D-250)", () => {
    const id = "018f0000-0000-7000-8000-0000000000c2";
    expect(noticeCopy(notice({ templateKey: "proposal.shared", entityId: id }))).toMatchObject({
      title: "Your hotel proposal is ready",
      href: `/portal/proposals/${id}`,
    });
    expect(noticeCopy(notice({ templateKey: "enquiry.confirmed" }))).toMatchObject({
      title: "Your hotel booking is confirmed",
      href: `/portal/requests/${ENQUIRY_ID}`,
    });
  });

  it("has words for every notice the team is sent, and opens what it is about (D-250)", () => {
    for (const templateKey of Object.keys(STAFF_NOTICES)) {
      const copy = noticeCopy(notice({ templateKey }));
      expect(copy.title).not.toBe("A notice from AMPM");
      // The email beside it opens the same screen (D-253); one about nothing opens the inbox.
      const emailed = noticeEmailPath(templateKey, ENQUIRY_ID);
      if (emailed !== null) expect(copy.href ?? "/account/notifications").toBe(emailed);
    }
    expect(noticeCopy(notice({ templateKey: "enquiry.submitted" }))).toEqual({
      title: "New hotel enquiry",
      body: "A client sent one. Open it to start.",
      href: `/enquiries/${ENQUIRY_ID}`,
    });
    const paid = notice({ templateKey: "subscription.activated.sales", entityId: "acc-1" });
    expect(noticeCopy(paid).href).toBe("/leads/accounts/acc-1");
  });

  it("opens the hotel's own form from a form notice, and the list from the daily summary (D-279)", () => {
    const withdrawal = notice({ templateKey: "system.hotel_form_withdrawal", entityId: "form-1" });
    expect(noticeCopy(withdrawal).href).toBe("/hotels-admin/requests/form-1");
    const summary = notice({ templateKey: "system.hotel_form_digest", entityId: null });
    expect(noticeCopy(summary).href).toBe("/hotels-admin/requests");
  });

  it("shows a notice it has no words for plainly, with nothing to open", () => {
    expect(noticeCopy(notice({ templateKey: "crm.something_new" }))).toEqual({
      title: "A notice from AMPM",
      body: null,
      href: null,
    });
  });
});

describe("isUnread and noticeTime", () => {
  it("counts every status but read as unread", () => {
    expect(isUnread(notice())).toBe(true);
    expect(isUnread(notice({ status: "read" }))).toBe(false);
  });

  it("gives the time today and the day before that", () => {
    const now = new Date(2026, 11, 16, 12, 0);
    const at = (day: number, month = 11) => new Date(2026, month, day, 7, 5).toISOString();
    expect(noticeTime(at(16), now)).toBe("07:05");
    expect(noticeTime(at(15), now)).toBe("15 December");
    expect(noticeTime(at(4, 10), now)).toBe("4 November");
  });
});

describe("the inbox's groups", () => {
  it("puts what came today first, each in the order it came, seen or not", () => {
    const now = new Date(2026, 11, 16, 12, 0);
    const at = (day: number, hour: number) => new Date(2026, 11, day, hour).toISOString();
    const items = [
      notice({ id: "a", createdAt: at(16, 9), status: "read" }),
      notice({ id: "b", createdAt: at(16, 8) }),
      notice({ id: "c", createdAt: at(15, 23) }),
      notice({ id: "d", createdAt: at(2, 9), status: "read" }),
    ];
    const { today, earlier } = groupNotices(items, now);
    expect(today.map(({ id }) => id)).toEqual(["a", "b"]);
    expect(earlier.map(({ id }) => id)).toEqual(["c", "d"]);
    expect(groupNotices([], now)).toEqual({ today: [], earlier: [] });
  });

  it("counts the new ones in words", () => {
    expect([0, 1, 3, 12].map(howManyNew)).toEqual([
      "You’ve seen them all",
      "One is new",
      "Three are new",
      "12 are new",
    ]);
  });
});
