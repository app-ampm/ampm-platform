import { View } from "react-native";

import { useWeddingDetails } from "@ampm/api-client";
import { SectionError, Skeleton } from "@ampm/ui";

import { PlanList } from "./plan-list";
import { WeddingDetailsForm } from "./wedding-details-form";

/**
 * The activation page's main column (CP-11, Q2, D-218): the "Your wedding" step until the client has
 * confirmed their details, then the plans to pay for. Saving the details refreshes the cached ones,
 * so the plans take the form's place without a navigation.
 */
export function ActivationPayment() {
  const wedding = useWeddingDetails();
  if (wedding.isPending) {
    return (
      <View testID="wedding-loading" accessible accessibilityLabel="Loading your wedding details">
        <Skeleton className="h-96 w-full rounded-lg" />
      </View>
    );
  }
  if (wedding.isError) {
    return (
      <SectionError
        title="Couldn't load your wedding details"
        error={wedding.error}
        onRetry={() => void wedding.refetch()}
      />
    );
  }
  if (wedding.data.confirmedAt === null) {
    return (
      <WeddingDetailsForm
        details={wedding.data}
        onSaved={() => {}}
        submitLabel="Continue to payment"
      />
    );
  }
  return <PlanList />;
}
