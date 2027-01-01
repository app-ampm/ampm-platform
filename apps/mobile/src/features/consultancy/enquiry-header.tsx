import { View } from "react-native";

import type { HotelEnquiryClientView } from "@ampm/core";
import { Icon, ScreenHeader, Stepper, Text, useLayoutAt } from "@ampm/ui";

import { useBackTo } from "@/navigation/use-back-to";

import { useEnquiryStatus } from "../portal/use-enquiry-status";
import { ENQUIRY_STEPS, enquiryStep } from "./consultancy.format";
import { isSettled, statusSentences, stayLine } from "./enquiry.format";
import { enquiryHotelName } from "./use-enquiry-hotel";

/** The one thing the page waits for, in gold: "Needs your answer by 20 January". */
function DueLine({ children }: { readonly children: string }) {
  return (
    <View className="flex-row items-center gap-2.5" testID="enquiry-due">
      <Icon name="alert-circle" size="sm" tone="accent" />
      <Text weight="semibold" tone="accent" className="text-md">
        {children}
      </Text>
    </View>
  );
}

/** Where it stands in a sentence or two, under how far it has come. */
export function EnquiryStanding({ enquiry }: { readonly enquiry: HotelEnquiryClientView }) {
  const { statusOf } = useEnquiryStatus();
  const { first, rest } = statusSentences(statusOf(enquiry, new Date()).line);
  return (
    <Text className="text-md" testID="enquiry-standing">
      <Text weight="bold" tone="primary" className="text-md">
        {first}
      </Text>
      {rest ? ` ${rest}` : ""}
    </Text>
  );
}

/** How far an enquiry has come. One that was closed without a booking has only the sentence under it. */
export function EnquiryProgress({ enquiry }: { readonly enquiry: HotelEnquiryClientView }) {
  const hasLabels = useLayoutAt("md");
  const step = enquiryStep(enquiry);
  if (step === null || step < 0 || isSettled(enquiry)) return null;
  return <Stepper orientation="bars" steps={ENQUIRY_STEPS} current={step} hasLabels={hasLabels} />;
}

export interface EnquiryHeaderProps {
  /** Undefined until it has loaded. */
  readonly enquiry: HotelEnquiryClientView | undefined;
}

/** The head of an enquiry's own page (AProposal): the hotel, the stay, how far it has come and where it stands. */
export function EnquiryHeader({ enquiry }: EnquiryHeaderProps) {
  const back = useBackTo("/portal/requests");
  const isDesk = useLayoutAt("lg");
  const { dueLine } = useEnquiryStatus();
  const due = enquiry ? dueLine(enquiry, new Date()) : null;
  const dueWords = due ? <DueLine>{due}</DueLine> : null;
  return (
    <View className="gap-4.5 lg:gap-7.5">
      <ScreenHeader
        size="hero"
        title={enquiryHotelName(enquiry)}
        subtitle={enquiry ? stayLine(enquiry) : undefined}
        onBack={back}
        backLabel="My enquiries"
        actions={isDesk ? dueWords : undefined}
      />
      {enquiry && enquiry.status !== "draft" ? (
        <View className="gap-3.5">
          <EnquiryProgress enquiry={enquiry} />
          {isDesk ? null : dueWords}
          {due ? null : <EnquiryStanding enquiry={enquiry} />}
        </View>
      ) : null}
    </View>
  );
}
