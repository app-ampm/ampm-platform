import { useState } from "react";
import { useRouter } from "expo-router";

import { useDiscardEnquiryDraft } from "@ampm/api-client";
import type { HotelEnquiryClientDetailView } from "@ampm/core";
import { Button, Callout, ConfirmSheet, Row, Stack, useToast } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

/** The discard and its confirm: done, the client is back at their requests. */
function useDiscardDraft(enquiryId: string) {
  const router = useRouter();
  const toast = useToast();
  const discard = useDiscardEnquiryDraft();
  const [confirming, setConfirming] = useState(false);
  const run = (): void =>
    discard.mutate(enquiryId, {
      onSuccess: () => {
        setConfirming(false);
        toast.show({ title: "Draft thrown away" });
        router.replace("/portal/requests");
      },
      onError: () =>
        toast.show({ title: "We couldn’t throw this draft away. Try again.", tone: "danger" }),
    });
  return { confirming, setConfirming, run, isPending: discard.isPending };
}

/**
 * A draft request's own actions (W5 slice 5c, D-227): finish it on the ask page, or throw it away. A
 * draft has not reached AMPM, so it has no agreement, proposals or activity to show, and no withdraw.
 */
export function EnquiryDraftActions({
  enquiry,
}: {
  readonly enquiry: HotelEnquiryClientDetailView;
}) {
  const link = usePageLink();
  const { confirming, setConfirming, run, isPending } = useDiscardDraft(enquiry.id);
  const resume = { pathname: "/portal/requests/new", params: { draftId: enquiry.id } } as const;
  return (
    <Stack gap={3}>
      <Callout kind="info" title="This enquiry isn’t sent yet">
        We haven’t seen it. Finish it and send it when you’re ready.
      </Callout>
      <Row gap={3} wrap>
        <Button {...link(resume)} testID="enquiry-draft-continue">
          Finish and send
        </Button>
        <Button
          variant="destructive"
          onPress={() => setConfirming(true)}
          testID="enquiry-draft-discard"
        >
          Throw it away
        </Button>
      </Row>
      <ConfirmSheet
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Throw this draft away?"
        description="It was never sent, so the hotel won’t know. You can ask again any time."
        confirmLabel="Throw it away"
        destructive
        loading={isPending}
        onConfirm={run}
        testID="enquiry-draft-discard-sheet"
      />
    </Stack>
  );
}
