import type { ReactNode } from "react";
import { View } from "react-native";

import { useClientFunctions } from "@ampm/api-client";
import { listInWords, type ClientWeddingView } from "@ampm/core";
import { Screen, ScreenHeader, SectionError, Skeleton, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { useWaitingApprovals } from "@/features/approvals/use-waiting-approvals";
import { useIsCutOff } from "@/features/day-phone/use-is-cut-off";
import { useShownGuests } from "@/features/family-guests/use-shown-guests";
import { standingFunctions } from "@/features/own-weddings/family-function.format";
import { KeptFunctionCard } from "@/features/own-weddings/kept-function-card";
import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";
import { WeddingStopNote } from "@/features/own-weddings/wedding-stop-note";

/**
 * Whether this phone was cut off before it could read what the family's day begins with, so that what it keeps is all
 * there is to show. A home that was read already stays as it is.
 */
export function useIsWithoutTheDay(): boolean {
  const isCutOff = useIsCutOff();
  const { isPending, isError } = useWaitingApprovals();
  return isCutOff && (isPending || isError);
}

/** What of the wedding is on the phone, as it really stands: guest numbers only once AMPM shows them. */
function useKeptWords(projectId: string): string {
  const { isShown } = useShownGuests(projectId);
  const parts = [
    "The programme",
    "the list of your files",
    ...(isShown ? ["your guest numbers"] : []),
  ];
  return `${listInWords(parts)} are on this phone.`;
}

function KeptFunctions({ projectId }: { readonly projectId: string }) {
  const functions = useClientFunctions(projectId);
  if (functions.isPending) return <Skeleton className="h-96 w-full rounded-md" />;
  if (functions.isError) {
    return (
      <SectionError
        title="Your functions"
        error={functions.error}
        onRetry={() => void functions.refetch()}
      />
    );
  }
  const standing = standingFunctions(functions.data.items);
  if (standing.length === 0) {
    return <Text testID="functions-none">Your functions show here once their days are set.</Text>;
  }
  return (
    <View testID="kept-functions">
      <RowList>
        {standing.map((fn) => (
          <KeptFunctionCard key={fn.id} projectId={projectId} fn={fn} />
        ))}
      </RowList>
    </View>
  );
}

export interface WeddingWithoutSignalProps {
  readonly wedding: ClientWeddingView;
  /** Which of their weddings, for a family on more than one. */
  readonly choice: ReactNode;
  readonly tabBar?: ReactNode;
}

/**
 * The family's home on a phone that is cut off (CP-20, App-Offline, D-417): what of their wedding is on it, each function
 * a press away, and what needs a signal.
 *
 *   if (useIsWithoutTheDay()) return <WeddingWithoutSignal wedding={wedding} choice={choice} tabBar={tabBar} />;
 */
export function WeddingWithoutSignal({ wedding, choice, tabBar }: WeddingWithoutSignalProps) {
  const stop = useWeddingStops()(wedding.id);
  const kept = useKeptWords(wedding.id);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={<ScreenHeader size="display" title="Your wedding still opens" subtitle={kept} />}
      testID="wedding-without-signal"
    >
      {choice}
      <WeddingStopNote stop={stop} />
      <KeptFunctions projectId={wedding.id} />
      <Text className="text-md">
        Approving and paying need a signal, so they can’t happen by accident.
      </Text>
    </Screen>
  );
}
