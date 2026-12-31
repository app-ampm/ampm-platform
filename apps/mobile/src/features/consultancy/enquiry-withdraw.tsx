import { useWithdrawEnquiry } from "@ampm/api-client";
import { isHotelEnquiryWithdrawable, type HotelEnquiryClientDetailView } from "@ampm/core";
import { Button, ConfirmSheet, useToast } from "@ampm/ui";

import { useRefusalWords } from "@/features/own-weddings/use-refusal-words";
import { useKeptFlag } from "@/lib/kept-state";

/**
 * Let a client withdraw their own hotel enquiry (B19 / CP-09). Offered only while the enquiry is live (the
 * active pipeline, before it is confirmed or closed); the server closes it with outcome "withdrawn", and a
 * confirmed or closed enquiry has no action here (the server refuses one too). Destructive, so it confirms
 * first through the shared sheet.
 */
export function EnquiryWithdraw({ enquiry }: { readonly enquiry: HotelEnquiryClientDetailView }) {
  const toast = useToast();
  const refusalWords = useRefusalWords();
  const withdraw = useWithdrawEnquiry(enquiry.id);
  const [confirming, setConfirming] = useKeptFlag(`withdraw-${enquiry.id}`);
  if (!isHotelEnquiryWithdrawable(enquiry.status)) return null;
  const run = (): void =>
    withdraw.mutate(undefined, {
      onSuccess: () => setConfirming(false),
      onError: (error) =>
        toast.show({
          title: refusalWords(error, "We couldn’t take it back. Try again."),
          tone: "danger",
        }),
    });
  return (
    <>
      <Button
        variant="link"
        size="sm"
        onPress={() => setConfirming(true)}
        className="self-start"
        testID="enquiry-withdraw"
      >
        Take this enquiry back
      </Button>
      <ConfirmSheet
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Take this enquiry back?"
        description="We and the hotel stop working on it. You can ask this hotel again later."
        confirmLabel="Take it back"
        destructive
        loading={withdraw.isPending}
        onConfirm={run}
        testID="enquiry-withdraw-sheet"
      />
    </>
  );
}
