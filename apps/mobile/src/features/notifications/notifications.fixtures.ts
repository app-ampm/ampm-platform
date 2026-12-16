import type { NotificationView } from "@ampm/core";

export const ENQUIRY_ID = "018f0000-0000-7000-8000-0000000000e1";

/** A delivered in-app notice; override what a test needs. */
export function notice(overrides: Partial<NotificationView> = {}): NotificationView {
  return {
    id: "018f0000-0000-7000-8000-000000000a01",
    channel: "in_app",
    templateKey: "enquiry.status_changed",
    status: "delivered",
    entityType: "hotel_enquiry",
    entityId: ENQUIRY_ID,
    createdAt: "2026-12-16T09:30:00.000Z",
    sentAt: "2026-12-16T09:30:00.000Z",
    deliveredAt: "2026-12-16T09:30:01.000Z",
    ...overrides,
  };
}
