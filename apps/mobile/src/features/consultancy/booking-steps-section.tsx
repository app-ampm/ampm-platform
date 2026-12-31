import { useBookingMilestones } from "@ampm/api-client";
import type { HotelEnquiryClientView } from "@ampm/core";
import { BookingSteps, Section, SectionError, Skeleton, Text } from "@ampm/ui";

import { bookingSteps, firstNight } from "./booking.format";

/** The booking step by step (ABooking), each with its day and whose it is, down to the first night. */
export function BookingStepsSection({ enquiry }: { readonly enquiry: HotelEnquiryClientView }) {
  const milestones = useBookingMilestones(enquiry.id);
  const now = new Date();
  if (milestones.isError)
    return (
      <SectionError
        title="We couldn’t load the booking’s steps"
        error={milestones.error}
        onRetry={() => void milestones.refetch()}
      />
    );
  const steps = bookingSteps(milestones.data?.items ?? [], now);
  const night = firstNight(enquiry.dateFrom, now);
  return (
    <Section title="Your booking, step by step" titleClassName="pb-2 lg:text-5xl">
      {milestones.isPending ? (
        <Skeleton className="h-80 w-full" testID="booking-steps-loading" />
      ) : steps.length > 0 ? (
        <BookingSteps
          steps={steps}
          end={night ? { label: night, icon: "bed" } : undefined}
          testID="booking-steps"
        />
      ) : (
        <Text className="text-md">
          We’re setting up your booking with the hotel. Each step shows here, with its day.
        </Text>
      )}
    </Section>
  );
}
