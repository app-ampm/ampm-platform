import { useState } from "react";
import { useRouter } from "expo-router";

import { useDiscardEnquiryDraft } from "@ampm/api-client";
import type { HotelEnquiryClientDetailView } from "@ampm/core";
import { Button, Callout, ConfirmSheet, Row, Stack, useToast } from "@ampm/ui";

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
        toast.show({ title: "Draft discarded" });
        router.replace("/portal/requests");
      },
      onError: () => toast.show({ title: "Could not discard this draft", tone: "danger" }),
    });
  return { confirming, setConfirming, run, isPending: discard.isPending };
}

/**
 * A draft request's own actions (W5 slice 5c, D-227): finish it in the CP-07 wizard, or discard it. A
 * draft has not reached AMPM, so it has no agreement, proposals or activity to show, and no withdraw.
 */
export function EnquiryDraftActions({
  enquiry,
}: {
  readonly enquiry: HotelEnquiryClientDetailView;
}) {
  const router = useRouter();
  const { confirming, setConfirming, run, isPending } = useDiscardDraft(enquiry.id);
  const resume = { pathname: "/portal/requests/new", params: { draftId: enquiry.id } } as const;
  return (
    <Stack gap={3}>
      <Callout kind="info" title="This request is a draft">
        AMPM has not seen it yet. Finish and send it when you are ready.
      </Callout>
      <Row gap={3} wrap>
        <Button onPress={() => router.push(resume)} testID="enquiry-draft-continue">
          Continue your request
        </Button>
        <Button
          variant="destructive"
          onPress={() => setConfirming(true)}
          testID="enquiry-draft-discard"
        >
          Discard draft
        </Button>
      </Row>
      <ConfirmSheet
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Discard this draft?"
        description="It was never sent, so nobody at AMPM will miss it. You can start a new request any time."
        confirmLabel="Discard draft"
        destructive
        loading={isPending}
        onConfirm={run}
        testID="enquiry-draft-discard-sheet"
      />
    </Stack>
  );
}
