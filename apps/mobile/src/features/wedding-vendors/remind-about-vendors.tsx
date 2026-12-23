import { useRemindAboutVendors } from "@ampm/api-client";
import { isAppError, type VendorOptionItem } from "@ampm/core";
import { Button, useToast } from "@ampm/ui";

import { remindedWords } from "@/features/wedding-approvals/tracker.format";

import { vendorRemindState } from "./vendor-options.format";

export interface RemindAboutVendorsProps {
  readonly projectId: string;
  readonly options: readonly VendorOptionItem[];
}

/**
 * One message to each of the family about the vendors they have still to choose (D-333), once a day at most: the
 * button says when today's has gone. Nothing while they have nothing to choose.
 *
 *   <RemindAboutVendors projectId={wedding.id} options={options} />
 */
export function RemindAboutVendors({ projectId, options }: RemindAboutVendorsProps) {
  const toast = useToast();
  const remind = useRemindAboutVendors(projectId);
  const state = vendorRemindState(options, new Date());
  if (!state) return null;
  const send = (): void =>
    remind.mutate(undefined, {
      onSuccess: ({ reminded }) => toast.show({ title: remindedWords(reminded), tone: "success" }),
      onError: (error) =>
        toast.show({
          title: isAppError(error) ? error.message : "That didn’t reach us. Try again.",
          tone: "danger",
        }),
    });
  return (
    <Button
      variant="secondary"
      icon="bell"
      disabled={!state.canSend}
      loading={remind.isPending}
      onPress={send}
      testID="wedding-vendors-remind"
    >
      {state.label}
    </Button>
  );
}
