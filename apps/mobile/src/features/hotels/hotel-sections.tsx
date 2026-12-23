import type { HotelDetailView } from "@ampm/core";

import { VideoList } from "@/components/video-list";

import { HotelAbout } from "./hotel-about";
import { HotelGallery } from "./hotel-gallery";
import { HotelKitchen } from "./hotel-kitchen";
import { HotelLocation } from "./hotel-location";
import type { HotelSection } from "./hotel-page.format";
import { HotelRooms } from "./hotel-rooms";
import { HotelWeddings } from "./hotel-weddings";

export interface HotelSectionBodyProps {
  readonly hotel: HotelDetailView;
  /** The costs and the venues are drawn by each page itself: they differ on a phone and at a desk. */
  readonly section: Exclude<HotelSection, "costs" | "venues">;
}

/** What is behind each of the hotel page's tabs that reads the same on every screen. */
export function HotelSectionBody({ hotel, section }: HotelSectionBodyProps) {
  if (section === "rooms") return <HotelRooms rooms={hotel.rooms} />;
  if (section === "menus") return <HotelKitchen hotel={hotel} />;
  if (section === "map") return <HotelLocation hotel={hotel} />;
  if (section === "photos") return <HotelGallery hotel={hotel} />;
  if (section === "videos") return <VideoList videos={hotel.videos} fallbackLabel="Hotel video" />;
  if (section === "weddings") return <HotelWeddings references={hotel.references} />;
  return <HotelAbout hotel={hotel} />;
}
