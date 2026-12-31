import type { ReactNode } from "react";
import { View } from "react-native";

import { useHotelMedia, useHotelReferences } from "@ampm/api-client";
import type { HotelStaffDetail } from "@ampm/core";
import { cn, Divider, Icon, Row, Skeleton, Text, Toggle } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { mediaRightsSummary, mediaRightsText } from "./media.format";
import { weddingsConsentText } from "./references.format";
import { useWebsiteSwitch } from "./use-website-switch";

interface CheckLineProps {
  readonly text: string;
  readonly isDone: boolean;
  readonly isFirst: boolean;
  readonly testID: string;
}

/** One thing on the list: a deep peacock tick once settled, a gold clock while it waits. */
function CheckLine({ text, isDone, isFirst, testID }: CheckLineProps) {
  return (
    <Row
      gap={3}
      className={cn("min-h-12.5 py-2", !isFirst && "border-t border-subtle")}
      testID={testID}
    >
      <View
        className={cn(
          "h-7 w-7 shrink-0 items-center justify-center rounded-full",
          isDone ? "on-peacock bg-surface" : "on-gold bg-surface",
        )}
      >
        <Icon name={isDone ? "check" : "clock"} size="xs" />
      </View>
      <Text weight="bold" className="flex-1">
        {text}
      </Text>
    </Row>
  );
}

/** The switch that puts the hotel on the website, locked until its photos are cleared. */
function WebsiteSwitch({ hotel }: { readonly hotel: HotelStaffDetail }) {
  const website = useWebsiteSwitch(hotel);
  return (
    <Row gap={2.5} align="center">
      {website.isLocked ? <Icon name="lock" tone="muted" size="sm" /> : null}
      <Toggle
        label="Show on the website"
        description={website.note}
        value={website.isOn}
        onValueChange={website.set}
        disabled={website.isDisabled}
        className="flex-1"
        testID="hotel-website-switch"
      />
    </Row>
  );
}

export interface HotelPhotosCardProps {
  readonly hotelId: string;
  /** The hotel once loaded, for the website switch. */
  readonly hotel: HotelStaffDetail | undefined;
  /** Under the list: the way to the photos, from the About page. */
  readonly action?: ReactNode;
}

/**
 * What stands between a hotel's pictures and its clients (Admin-Hotel's "Photos and film"): its photos and
 * videos, and its past weddings, each settled or still waiting for a yes (GP-20), then the switch that puts
 * the hotel on the website. The counts wait for the whole list, so they are never those of a first page.
 *
 *   <HotelPhotosCard hotelId={id} hotel={hotel.data} />
 */
export function HotelPhotosCard({ hotelId, hotel, action }: HotelPhotosCardProps) {
  const media = useHotelMedia(hotelId);
  const references = useHotelReferences(hotelId);
  const complete = media.data && media.data.nextCursor === null ? media.data.items : [];
  const lines = mediaRightsSummary(complete).map((line) => ({
    key: line.kind as string,
    text: mediaRightsText(line),
    isDone: line.needConsent === 0,
  }));
  const weddings = weddingsConsentText(references.data ?? []);
  const checks = weddings ? [...lines, { key: "weddings", ...weddings }] : lines;
  return (
    <Panel title="Photos and film" testID="hotel-photos-card">
      {media.isPending ? <Skeleton className="h-12 w-full" /> : null}
      {media.data && media.data.items.length === 0 ? (
        <Text tone="muted">
          No photos yet. Clients see its name on a plain panel until there are some.
        </Text>
      ) : null}
      {checks.length > 0 ? (
        <View>
          {checks.map((check, index) => (
            <CheckLine
              key={check.key}
              text={check.text}
              isDone={check.isDone}
              isFirst={index === 0}
              testID={`media-rights-${check.key}`}
            />
          ))}
        </View>
      ) : null}
      {hotel ? (
        <>
          <Divider />
          <WebsiteSwitch hotel={hotel} />
        </>
      ) : null}
      {action}
    </Panel>
  );
}
