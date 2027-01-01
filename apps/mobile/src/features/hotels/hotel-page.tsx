import { useState, type ReactNode } from "react";
import { View } from "react-native";

import { withShortMonths, type HotelDetailView } from "@ampm/core";
import { Band, Screen, Text, useLayoutAt } from "@ampm/ui";

import type { BackLinkProps } from "@/components/back-link";
import { AskAmpmButton } from "@/features/chat/ask-ampm-button";

import {
  AskAboutDatesButton,
  CompareButton,
  SaveButton,
  SaveChip,
  type HotelPagePermissions,
} from "./hotel-actions";
import { HotelAnswers } from "./hotel-answers";
import type { DatesAsked } from "./hotel-answers.format";
import { HotelClosing } from "./hotel-closing";
import { HotelCosts } from "./hotel-costs";
import { HotelFooter } from "./hotel-footer";
import { HotelJumps, useHotelPartRefs, type HotelPartRefs } from "./hotel-jumps";
import { hotelPartLinks, pagePictures } from "./hotel-page.format";
import { HotelPicturesSheet, HotelStrip } from "./hotel-pictures";
import { hasPractical, HotelPractical } from "./hotel-practical";
import { HotelRooms } from "./hotel-rooms";
import { HotelTop } from "./hotel-top";
import { HotelVenues } from "./hotel-venues";
import { HotelWeddings } from "./hotel-weddings";

/** The wedding's dates as the client gave them, in a sentence and on a button. */
export interface HotelDates {
  /** "19 to 21 November 2027". */
  readonly long: string;
  /** "19 to 21 November", without its year while it is near. */
  readonly short: string;
}

export interface HotelPageProps {
  readonly hotel: HotelDetailView;
  /** What the account may do here; staff previewing the page (D-236) pass none. */
  readonly permissions: HotelPagePermissions;
  /** How many are coming and when, as the client told AMPM; null while they have not. */
  readonly guests: number | null;
  readonly dates: HotelDates | null;
  /** What came of asking this hotel about them; null for whoever may not ask. */
  readonly asked: DatesAsked | null;
  /** The round arrow over a phone's picture: where the client came from. */
  readonly onBack: () => void;
  /** The link over the page at a desk, which says where it goes. */
  readonly upLink: Pick<BackLinkProps, "label" | "href" | "onPress">;
  /** A notice on the page: the staff preview's "as a client sees it". */
  readonly banner?: ReactNode;
}

const askLabel = (dates: HotelDates | null) => `Ask about ${dates?.short ?? "my dates"}`;
const DEMO_LABEL = "Talk to AMPM about it";

/** Beside "Compare" on a phone there is room for "19 to 21 Nov", and not for two months. */
const PHONE_DATES = 12;

function phoneAskLabel(dates: HotelDates | null): string {
  const short = withShortMonths(dates?.short ?? "");
  return short && short.length <= PHONE_DATES ? `Ask about ${short}` : askLabel(null);
}

/** What it costs, and at a desk the way to ask beside it: a phone has that at the foot of its window. */
function CostsCard({ hotel, permissions, dates, asked }: HotelPageProps) {
  const { canRequest, canSave, isDemo } = permissions;
  const isDesk = useLayoutAt("lg");
  return (
    <HotelCosts rates={hotel.rates}>
      {isDesk && canRequest ? (
        <AskAboutDatesButton
          hotel={hotel}
          label={isDemo ? DEMO_LABEL : askLabel(dates)}
          enquiryId={asked?.enquiryId}
          className="self-stretch"
          testID="hotel-ask-costs"
        />
      ) : null}
      {isDesk && canSave && !canRequest ? (
        <SaveButton hotel={hotel} className="self-stretch" />
      ) : null}
      <AskAmpmButton
        about={{ hotelId: hotel.id }}
        look="link"
        label="Ask AMPM a question"
        className="self-center"
      />
    </HotelCosts>
  );
}

function Description({ text }: { readonly text: string | null }) {
  if (!text) return null;
  return (
    <View className="rounded bg-surface-elevated px-5 py-5 md:px-7 md:py-6" testID="hotel-words">
      <Text tone="primary" className="lg:text-lg">
        {text}
      </Text>
    </View>
  );
}

/** Whether everyone fits, and beside it what it costs: the two things a family came for, in one look. */
function Overview(props: HotelPageProps) {
  const { hotel, guests, asked } = props;
  const isDesk = useLayoutAt("lg");
  const answers = <HotelAnswers hotel={hotel} guests={guests} dates={asked} />;
  const words = <Description text={hotel.description} />;
  if (!isDesk)
    return (
      <View className="gap-7">
        {answers}
        <CostsCard {...props} />
        {words}
      </View>
    );
  return (
    <View className="flex-row items-start gap-12 xl:gap-16">
      <View className="min-w-0 flex-1 gap-6.5">
        {answers}
        {words}
      </View>
      <View className="w-96 xl:w-112" testID="hotel-detail-side">
        <CostsCard {...props} />
      </View>
    </View>
  );
}

/** The row under the picture: the links to the page's parts, and at a desk keeping the hotel and comparing it. */
function PageBar({
  hotel,
  permissions,
  parts,
}: Pick<HotelPageProps, "hotel" | "permissions"> & { readonly parts: HotelPartRefs }) {
  const isDesk = useLayoutAt("lg");
  const { canSave, canRequest } = permissions;
  return (
    <Band
      className="border-b border-subtle"
      columnClassName="lg:flex-row lg:items-center lg:justify-between lg:gap-8"
    >
      <HotelJumps links={hotelPartLinks(hotel, hasPractical(hotel))} parts={parts} />
      {isDesk && canSave ? (
        <View className="flex-row items-center gap-2.5">
          {canRequest ? <SaveChip hotel={hotel} /> : null}
          <CompareButton hotel={hotel} />
        </View>
      ) : null}
    </Band>
  );
}

/** The space over and under a part that stands on the page itself. */
const PART = "py-11 lg:py-18";

/** Everything under the first screenful, a part each, and only what the hotel has told AMPM. */
function HotelParts({
  hotel,
  guests,
  parts,
}: Pick<HotelPageProps, "hotel" | "guests"> & { readonly parts: HotelPartRefs }) {
  const isDesk = useLayoutAt("lg");
  const { strip } = pagePictures(hotel);
  return (
    <>
      {hotel.venues.length > 0 ? (
        <Band ref={parts.venues} isRuled columnClassName={PART}>
          <HotelVenues venues={hotel.venues} guests={guests} />
        </Band>
      ) : null}
      {isDesk && strip.length > 0 ? <HotelStrip hotel={hotel} images={strip} /> : null}
      {hotel.rooms.length > 0 ? (
        <Band ref={parts.rooms} isRuled={!isDesk || strip.length === 0} columnClassName={PART}>
          <HotelRooms hotel={hotel} />
        </Band>
      ) : null}
      {hasPractical(hotel) ? (
        <Band ref={parts.practical} tone="ivory" columnClassName={PART}>
          <HotelPractical hotel={hotel} />
        </Band>
      ) : null}
      {hotel.references.length > 0 ? (
        <Band ref={parts.weddings} columnClassName={PART}>
          <HotelWeddings references={hotel.references} />
        </Band>
      ) : null}
    </>
  );
}

/**
 * The hotel (AHotel, AmHotel): one long page under its own picture. Do we fit and what does it cost come first, then the
 * venues to scale, the rooms, the way there and earlier weddings. A phone keeps the one gold button at its foot; at a
 * desk it closes the page.
 */
export function HotelPage(props: HotelPageProps) {
  const { hotel, permissions, guests, dates, asked, banner } = props;
  const isDesk = useLayoutAt("lg");
  const parts = useHotelPartRefs();
  const [isShowingPictures, setShowingPictures] = useState(false);
  const canAct = permissions.canRequest || permissions.canSave;
  return (
    <Screen
      width="bands"
      edges={isDesk ? "inset" : "bleed"}
      footer={
        !isDesk && canAct ? (
          <HotelFooter
            hotel={hotel}
            permissions={permissions}
            askLabel={permissions.isDemo ? DEMO_LABEL : phoneAskLabel(dates)}
            enquiryId={asked?.enquiryId}
          />
        ) : undefined
      }
      testID="hotel"
    >
      <HotelTop {...props} onShowPictures={() => setShowingPictures(true)} />
      {banner ? <Band columnClassName="py-5">{banner}</Band> : null}
      <PageBar hotel={hotel} permissions={permissions} parts={parts} />
      <Band ref={parts.overview} columnClassName="pb-12 pt-7.5 lg:pb-18 lg:pt-12.5">
        <Overview {...props} />
      </Band>
      <HotelParts hotel={hotel} guests={guests} parts={parts} />
      {isDesk && permissions.canRequest ? (
        <HotelClosing
          hotel={hotel}
          image={pagePictures(hotel).closing}
          dates={dates?.long ?? null}
          asked={asked}
          isDemo={permissions.isDemo}
        />
      ) : null}
      <HotelPicturesSheet
        hotel={hotel}
        open={isShowingPictures}
        onClose={() => setShowingPictures(false)}
      />
    </Screen>
  );
}
