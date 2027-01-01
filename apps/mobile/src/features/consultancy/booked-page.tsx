import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useBookingMilestones } from "@ampm/api-client";
import { figureText, formatShortDayRange, type HotelEnquiryClientDetailView } from "@ampm/core";
import { Band, Button, PhotoHero, Screen, Section, Text, uiCopy, useLayoutAt } from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { PageColumns } from "@/components/page-columns";
import { Panel } from "@/components/panel";
import { AskAmpmButton } from "@/features/chat/ask-ampm-button";
import { daysToGo } from "@/features/weddings/weddings.format";
import { useIsChatClient } from "@/navigation/client-chat";
import { useBackTo } from "@/navigation/use-back-to";

import { HotelPicture } from "../hotels/hotel-picture";
import { hasHotelPicture } from "../hotels/hotels.format";
import { YourPapers } from "./accepted-proposal";
import { leftTitle, leftToDo, type ToDo } from "./booking.format";
import { EnquiryAbout } from "./enquiry-about";
import { EnquiryActivity } from "./enquiry-activity";
import { EnquiryAgreement } from "./enquiry-agreement";
import type { EnquiryPageProps } from "./enquiry-page.types";
import { ReadOnlyNote } from "./read-only-note";
import { useEnquiryHotel } from "./use-enquiry-hotel";
import { VisitsSection } from "./visits-section";

interface BookedProps {
  readonly enquiry: HotelEnquiryClientDetailView;
}

/** The stay in a word or two each, over the page: the nights, the rooms, the guests. */
function StayFacts({ enquiry }: BookedProps) {
  const { dateFrom, dateTo, roomsRequired, guestEstimate } = enquiry;
  const facts = [
    { label: "Nights", value: formatShortDayRange(dateFrom, dateTo, new Date()) },
    ...(roomsRequired ? [{ label: "Rooms", value: figureText(roomsRequired) }] : []),
    { label: "Guests", value: figureText(guestEstimate) },
  ];
  return (
    <View role="list" className="flex-row flex-wrap gap-x-9 gap-y-3 lg:gap-x-14">
      {facts.map(({ label, value }) => (
        <View key={label} role="listitem" accessible accessibilityLabel={`${label}: ${value}`}>
          <Text className="text-sm">{label}</Text>
          <Text weight="semibold" tone="primary">
            {value}
          </Text>
        </View>
      ))}
    </View>
  );
}

function BookedTop({ enquiry }: BookedProps) {
  const back = useBackTo("/portal/requests");
  const insets = useSafeAreaInsets();
  const isDesk = useLayoutAt("lg");
  const { hotel, name } = useEnquiryHotel(enquiry);
  return (
    <PhotoHero
      photo={{
        // Without a photograph its panel would say the name a second time, under the title.
        picture:
          hotel && hasHotelPicture(hotel) ? (
            <HotelPicture hotel={hotel} className="absolute inset-0 h-full w-full" />
          ) : null,
      }}
      top={
        isDesk ? (
          <Band columnClassName="pt-5">
            <BackLink label="My enquiries" onPress={back} />
          </Band>
        ) : (
          // The status bar's height is the device's own measure.
          <View className="flex-row px-5 pt-2" style={{ marginTop: insets.top }}>
            <Button
              variant="night"
              size="sm"
              icon="arrow-left"
              accessibilityLabel={uiCopy.screenHeader.back}
              onPress={back}
            />
          </View>
        )
      }
      className="min-h-112 lg:min-h-160"
      testID="booked-top"
    >
      <Band columnClassName="gap-5 pb-6 lg:gap-7.5 lg:pb-10">
        <View className="gap-2 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
          <Text variant="hero" className="shrink md:text-6.5xl xl:text-7xl">
            {`${name} is booked`}
          </Text>
          <Text
            variant={isDesk ? "heading" : "body"}
            accessibilityRole="text"
            tone="primary"
            className="lg:pb-2.5 lg:text-4xl"
          >
            {daysToGo(enquiry, new Date())}
          </Text>
        </View>
        <StayFacts enquiry={enquiry} />
      </Band>
    </PhotoHero>
  );
}

function ToDoRow({ step }: { readonly step: Omit<ToDo, "key"> }) {
  const { title, detail, day, isLate } = step;
  return (
    <View
      role="listitem"
      className="gap-1 border-t border-subtle py-4 md:flex-row md:justify-between md:gap-8 md:py-5.5"
    >
      <View className="min-w-0 md:flex-1">
        <Text variant="heading" aria-level={3} className="text-2xl lg:text-4xl">
          {title}
        </Text>
        <Text className="pt-1 text-md">{detail}</Text>
      </View>
      {day ? (
        <Text weight="semibold" tone={isLate ? "accent" : "primary"} className="text-md md:pt-2">
          {isLate ? `${day}, which has passed` : day}
        </Text>
      ) : null}
    </View>
  );
}

/** What the family still has to do before the first night. Nothing once it is all done. */
function LeftToDo({ enquiry }: BookedProps) {
  const milestones = useBookingMilestones(enquiry.id);
  const left = leftToDo(milestones.data?.items ?? [], new Date());
  if (left.length === 0) return null;
  return (
    <Section title={leftTitle(left.length)} titleClassName="lg:text-5.5xl" testID="left-to-do">
      <View role="list" className="border-b border-subtle">
        {left.map(({ key, ...step }) => (
          <ToDoRow key={key} step={step} />
        ))}
      </View>
      <Text tone="muted" className="text-sm">
        We remind you before each one.
      </Text>
    </Section>
  );
}

/** For a family whose wedding AMPM isn't planning: the rest of it, to talk about. */
function PlanTheRest({ enquiry }: BookedProps) {
  const isChatClient = useIsChatClient();
  if (enquiry.projectId || !isChatClient) return null;
  return (
    <Panel title="Shall we plan the rest?" tone="ivory" testID="plan-the-rest">
      <Text className="text-md">
        The design, the vendors, your guests and the days themselves. AMPM can take on all of it, or
        the parts you choose.
      </Text>
      <AskAmpmButton
        about={{ enquiryId: enquiry.id }}
        look="primary"
        label="Talk to AMPM"
        fullWidth
        className="mt-2"
      />
    </Panel>
  );
}

/** The enquiry once its hotel is booked (ABooked): the hotel, how long to go, and the little that is left to do. */
export function BookedPage({ enquiry, onEditNote, isReadOnly, stop }: EnquiryPageProps) {
  const isDesk = useLayoutAt("lg");
  return (
    <Screen width="bands" edges={isDesk ? "inset" : "bleed"} testID="booked">
      <BookedTop enquiry={enquiry} />
      <Band columnClassName="gap-9 pb-12 pt-9 lg:pt-13">
        <ReadOnlyNote stop={stop} />
        <PageColumns
          main={
            <>
              <LeftToDo enquiry={enquiry} />
              <VisitsSection enquiryId={enquiry.id} isReadOnly={isReadOnly} />
              <EnquiryAbout enquiry={enquiry} onEditNote={onEditNote} />
              <EnquiryActivity events={enquiry.events} />
            </>
          }
          side={
            <>
              <PlanTheRest enquiry={enquiry} />
              <YourPapers enquiryId={enquiry.id} />
              <EnquiryAgreement enquiryId={enquiry.id} />
            </>
          }
        />
      </Band>
    </Screen>
  );
}
