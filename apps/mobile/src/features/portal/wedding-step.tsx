import { View } from "react-native";

import { useWeddingDetails } from "@ampm/api-client";
import { SectionError, Skeleton } from "@ampm/ui";

import { WeddingDetailsForm } from "./wedding-details-form";
import { WeddingSummary } from "./wedding-summary";

/**
 * The first half of the payment page (CP-11, Q2, D-218): the wedding's details to fill in until the
 * client confirms them, then the same at a glance. Saving refreshes the cached details, so the plan to
 * pay for follows without a navigation.
 */
export function WeddingStep({ title }: { readonly title?: string | undefined }) {
  const wedding = useWeddingDetails();
  if (wedding.isPending) {
    return (
      <View testID="wedding-loading" accessible accessibilityLabel="Loading your wedding details">
        <Skeleton className="h-80 w-full rounded-xl md:rounded-3xl" />
      </View>
    );
  }
  if (wedding.isError) {
    return (
      <SectionError
        title="Couldn’t load your wedding details"
        error={wedding.error}
        onRetry={() => void wedding.refetch()}
      />
    );
  }
  return wedding.data.confirmedAt === null ? (
    <WeddingDetailsForm
      title={title}
      details={wedding.data}
      onSaved={() => {}}
      submitLabel="Continue to payment"
    />
  ) : (
    <WeddingSummary title={title} />
  );
}
