import type { HotelClientPreview } from "@ampm/core";

/** The preview's notice: what this page is, and whether clients can open the hotel yet. */
export function hotelPreviewNotice(
  preview: Pick<HotelClientPreview, "status" | "visibleToClients">,
): {
  readonly kind: "info" | "warning";
  readonly title: string;
  readonly text: string;
} {
  if (preview.visibleToClients) {
    return {
      kind: "info",
      title: "Preview as client",
      text: "This is the hotel page a paying client sees. Their own actions, like Save and Check availability, are left out.",
    };
  }
  const status = preview.status === "draft" ? "a draft" : "inactive";
  return {
    kind: "warning",
    title: "Clients can't see this hotel yet",
    text: `The hotel is ${status}, so no client can open it. This is the page they will see once it is active.`,
  };
}
