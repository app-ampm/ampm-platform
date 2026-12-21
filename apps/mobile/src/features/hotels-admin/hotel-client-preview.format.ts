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
      title: "This is what clients see",
      text: "The buttons they use to save it and to ask us about dates are left out.",
    };
  }
  const status = preview.status === "draft" ? "a draft" : "inactive";
  return {
    kind: "warning",
    title: "Clients can’t see this hotel yet",
    text: `It is ${status}. This is the page they will see once it is active.`,
  };
}
