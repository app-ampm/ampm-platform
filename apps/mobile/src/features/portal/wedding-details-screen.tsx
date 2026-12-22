import type { ReactNode } from "react";
import { useRouter } from "expo-router";

import { useWeddingDetails } from "@ampm/api-client";
import { QueryErrorState, Screen, ScreenHeader, Skeleton } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";
import { useMoveOn } from "@/navigation/use-move-on";

import { WeddingDetailsForm } from "./wedding-details-form";

function WeddingDetailsBody() {
  const router = useRouter();
  const moveOn = useMoveOn();
  const wedding = useWeddingDetails();
  const goToSignIn = useGoToSignIn();
  if (wedding.isPending)
    return <Skeleton className="h-96 w-full rounded-lg" testID="wedding-loading" />;
  if (wedding.isError) {
    return (
      <QueryErrorState
        error={wedding.error}
        onRetry={() => void wedding.refetch()}
        onSignIn={goToSignIn}
      />
    );
  }
  return (
    <WeddingDetailsForm
      details={wedding.data}
      onSaved={() => moveOn(() => router.back())}
      submitLabel="Save"
    />
  );
}

/** The client changes their wedding details, `/portal/wedding/details` (CP-11, D-218); saving goes back. */
export function WeddingDetailsScreen({ tabBar }: { readonly tabBar?: ReactNode }) {
  const router = useRouter();
  return (
    <Screen
      tabBar={tabBar}
      header={<ScreenHeader title="Your wedding" onBack={() => router.back()} />}
    >
      <WeddingDetailsBody />
    </Screen>
  );
}
