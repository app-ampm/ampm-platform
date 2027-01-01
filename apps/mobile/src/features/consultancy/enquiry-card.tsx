import { Pressable, View } from "react-native";
import type { Href } from "expo-router";

import type { HotelEnquiryClientView } from "@ampm/core";
import {
  Button,
  Card,
  cn,
  focusRingStyles,
  pagePress,
  Stepper,
  Text,
  useLargeText,
  useLayoutAt,
} from "@ampm/ui";

import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";
import { usePageLink } from "@/navigation/use-page-link";

import { HotelPhoto } from "../hotels/hotel-photo";
import { isWaitingOnClient } from "../portal/next-step";
import { useEnquiryStatus } from "../portal/use-enquiry-status";
import { ENQUIRY_STEPS, enquiryStep } from "./consultancy.format";
import { enquiryLine, isSettled, statusSentences } from "./enquiry.format";
import { HotelStandIn } from "./hotel-stand-in";
import { useEnquiryHotel } from "./use-enquiry-hotel";
import { useIsReadOnly } from "./use-is-read-only";

export interface EnquiryCardProps {
  readonly enquiry: HotelEnquiryClientView;
  /** The page's one ivory card: the enquiry whose answer is wanted first. */
  readonly isLead?: boolean | undefined;
}

interface PartProps {
  readonly enquiry: HotelEnquiryClientView;
  readonly isLead: boolean;
}

interface EnquiryAction {
  readonly label: string;
  readonly href: Href;
}

/**
 * What the client can do about it from the list: finish it, answer it, try again, or look closer, which is
 * all there is while their enquiries can only be read.
 */
function enquiryAction(enquiry: HotelEnquiryClientView, isReadOnly: boolean): EnquiryAction {
  if (enquiry.status === "draft" && !isReadOnly)
    return {
      label: "Finish and send",
      href: { pathname: "/portal/requests/new", params: { draftId: enquiry.id } },
    };
  if (enquiry.outcome === "no_availability" && !isReadOnly)
    return {
      label: "Try other dates",
      href: { pathname: "/portal/requests/new", params: { hotelId: enquiry.hotelId } },
    };
  const isWaiting = isWaitingOnClient(enquiry);
  return {
    label: isWaiting ? "Read the proposal" : "See the details",
    href: `/portal/requests/${enquiry.id}`,
  };
}

/** The one thing to do about it: dark on the ivory card, an outline on the others, a phone's as wide as its card. */
function ActionButton({ enquiry, isLead, name }: PartProps & { readonly name: string }) {
  const link = usePageLink();
  const isWide = useLayoutAt("md");
  const stop = useWeddingStops()(enquiry.projectId);
  const action = enquiryAction(enquiry, useIsReadOnly() || stop !== null);
  return (
    <Button
      variant={isLead ? "primary" : "secondary"}
      size={isLead && !isWide ? "lg" : "md"}
      fullWidth={!isWide}
      {...link(action.href)}
      accessibilityLabel={`${action.label}, ${name}`}
      className="md:shrink-0"
      testID={`request-action-${enquiry.id}`}
    >
      {action.label}
    </Button>
  );
}

/** The hotel's name, which opens the enquiry. */
function HotelName({ enquiry, isLead, name }: PartProps & { readonly name: string }) {
  const link = usePageLink();
  return (
    <Pressable
      {...pagePress(link(`/portal/requests/${enquiry.id}`))}
      accessibilityLabel={`${name}, ${enquiryLine(enquiry, new Date())}`}
      className={cn(
        "group min-h-touch justify-center self-start rounded-sm md:min-h-0",
        focusRingStyles,
      )}
      testID={`request-open-${enquiry.id}`}
    >
      <Text
        variant="heading"
        className={cn(
          "web:group-hover:underline",
          isLead ? "font-display-semibold text-4xl lg:text-5.5xl" : "text-2xl md:text-4xl",
        )}
      >
        {name}
      </Text>
    </Pressable>
  );
}

/** Where it stands in a sentence or two, the first of them the stronger. */
function Standing({ enquiry, isLead }: PartProps) {
  const { statusOf } = useEnquiryStatus();
  const { first, rest } = statusSentences(statusOf(enquiry, new Date()).line);
  const isWide = useLayoutAt("md");
  return (
    <View className="min-w-0 md:flex-1">
      <Text className={cn("text-sm md:text-md", isLead && "text-md lg:text-lg")}>
        <Text
          weight="bold"
          tone="primary"
          className={cn("text-sm md:text-md", isLead && "text-md lg:text-lg")}
        >
          {first}
        </Text>
        {rest ? `${isWide ? "\n" : " "}${rest}` : ""}
      </Text>
    </View>
  );
}

function Progress({ enquiry, isLead }: PartProps) {
  // The names need the width of a desk; on a phone and a tablet the bars stand for them.
  const hasLabels = useLayoutAt("lg");
  const step = enquiryStep(enquiry);
  if (step === null || step < 0 || isSettled(enquiry)) return null;
  return (
    <Stepper
      orientation="bars"
      steps={ENQUIRY_STEPS}
      current={step}
      hasLabels={hasLabels}
      isNowFilled={isLead}
    />
  );
}

function Picture({
  enquiry,
  className,
}: { readonly className: string } & Pick<PartProps, "enquiry">) {
  const { hotel, isReading } = useEnquiryHotel(enquiry);
  if (!hotel) return <HotelStandIn isReading={isReading} className={className} />;
  return <HotelPhoto hotel={hotel} className={className} isSmall />;
}

/** At a desk: the picture down the card's left side, and what can be done at the right. */
function DeskCard({ enquiry, isLead }: PartProps) {
  const { name } = useEnquiryHotel(enquiry);
  const part = { enquiry, isLead };
  return (
    <>
      <Picture
        enquiry={enquiry}
        className={cn("shrink-0 self-stretch", isLead ? "w-64 lg:w-80 xl:w-96" : "w-52 lg:w-64")}
      />
      <View
        className={cn(
          "min-w-0 flex-1 justify-center gap-5",
          isLead ? "min-h-72 p-6 lg:px-9 lg:py-8" : "min-h-40 px-6 py-5.5 lg:px-7",
        )}
      >
        <View className="gap-1.5">
          <HotelName {...part} name={name} />
          <Text className="text-sm">{enquiryLine(enquiry, new Date())}</Text>
        </View>
        <Progress {...part} />
        <View className="flex-row flex-wrap items-center gap-x-7 gap-y-4">
          <Standing {...part} />
          <ActionButton {...part} name={name} />
        </View>
      </View>
    </>
  );
}

/** On a phone: the lead's picture across the card, a small one beside the name on the others, over it in large text. */
function PhoneCard({ enquiry, isLead }: PartProps) {
  const { name } = useEnquiryHotel(enquiry);
  const isLargeText = useLargeText();
  const part = { enquiry, isLead };
  if (isLead)
    return (
      <>
        <Picture enquiry={enquiry} className="h-48 w-full" />
        <View className="gap-4 p-5">
          <View>
            <HotelName {...part} name={name} />
            <Text className="text-sm">{enquiryLine(enquiry, new Date())}</Text>
          </View>
          <Progress {...part} />
          <Standing {...part} />
          <ActionButton {...part} name={name} />
        </View>
      </>
    );
  return (
    <View className="gap-3.5 p-4">
      <View className={cn("gap-3.5", !isLargeText && "flex-row")}>
        <Picture enquiry={enquiry} className="h-24 w-24 shrink-0 rounded" />
        <View className={cn("min-w-0 gap-1", !isLargeText && "flex-1")}>
          <HotelName {...part} name={name} />
          <Standing {...part} />
        </View>
      </View>
      <Progress {...part} />
      <ActionButton {...part} name={name} />
    </View>
  );
}

/**
 * One enquiry (AEnquiries): the hotel, how far it has come, where it stands in words and what to do about it. The one
 * whose answer is wanted first is the page's ivory card; the rest are panels.
 *
 *   <EnquiryCard enquiry={enquiry} isLead={enquiry === lead} />
 */
export function EnquiryCard({ enquiry, isLead = false }: EnquiryCardProps) {
  const isWide = useLayoutAt("md");
  const Layout = isWide ? DeskCard : PhoneCard;
  return (
    <Card
      tone={isLead ? "ivory" : "night"}
      padding="none"
      className="overflow-hidden md:flex-row"
      testID={`request-${enquiry.id}`}
    >
      <Layout enquiry={enquiry} isLead={isLead} />
    </Card>
  );
}
