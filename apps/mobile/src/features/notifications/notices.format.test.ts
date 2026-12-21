import { noticeEmailPath, STAFF_NOTICES } from "@ampm/core";

import { ENQUIRY_ID, notice } from "./notifications.fixtures";
import { groupNoticesByDay, isUnread, noticeCopy, noticeTime } from "./notices.format";

describe("noticeCopy", () => {
  it("opens the request a status change is about", () => {
    expect(noticeCopy(notice())).toEqual({
      title: "Your hotel request has an update",
      body: "Open it to see where it stands.",
      href: `/portal/requests/${ENQUIRY_ID}`,
    });
  });

  it("leads an agreement to the requests and a plan notice to discovery or home", () => {
    const agreement = notice({ templateKey: "agreement.sent", entityType: "service_agreement" });
    expect(noticeCopy(agreement).href).toBe("/portal/requests");
    expect(noticeCopy(notice({ templateKey: "subscription.activated" })).href).toBe("/hotels");
    expect(noticeCopy(notice({ templateKey: "subscription.expiring" })).title).toBe(
      "Your plan ends soon",
    );
    expect(noticeCopy(notice({ templateKey: "subscription.expired" })).href).toBe("/portal");
    expect(noticeCopy(notice({ templateKey: "subscription.suspended" })).title).toBe(
      "Your plan is paused",
    );
    expect(noticeCopy(notice({ templateKey: "subscription.resumed" })).href).toBe("/hotels");
    expect(noticeCopy(notice({ templateKey: "subscription.cancelled" })).href).toBe("/portal");
    const extended = noticeCopy(notice({ templateKey: "subscription.extended" }));
    expect(extended).toMatchObject({ title: "Your plan was extended", href: "/portal" });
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

  it("opens the request AMPM opened for the client (D-229)", () => {
    const opened = notice({
      templateKey: "enquiry.opened_for_you",
      entityType: "hotel_enquiry",
      entityId: "018f0000-0000-7000-8000-0000000000e1",
    });
    expect(noticeCopy(opened)).toMatchObject({
      title: "AMPM opened a hotel request for you",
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

  it("gives the 24-hour time, and nothing for a bad value", () => {
    const local = new Date(2026, 11, 16, 7, 5).toISOString();
    expect(noticeTime(local)).toBe("07:05");
    expect(noticeTime("not a date")).toBe("");
  });
});

describe("groupNoticesByDay", () => {
  const now = new Date(2026, 11, 16, 12, 0);
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour).toISOString();

  it("names today and yesterday, dates the rest, and keeps the newest-first order", () => {
    const items = [
      notice({ id: "a", createdAt: at(16, 10) }),
      notice({ id: "b", createdAt: at(16, 8) }),
      notice({ id: "c", createdAt: at(15, 20) }),
      notice({ id: "d", createdAt: at(12, 9) }),
    ];
    const days = groupNoticesByDay(items, now);
    expect(days.map((day) => day.label)).toEqual(["Today", "Yesterday", "12 Dec 2026"]);
    expect(days[0]?.notices.map((n) => n.id)).toEqual(["a", "b"]);
  });

  it("is empty for no notices", () => {
    expect(groupNoticesByDay([], now)).toEqual([]);
  });
});
