import { useWithdrawRequest } from "@ampm/api-client";
import { isAppError, type ClientRequestDetail } from "@ampm/core";
import { Button, ConfirmSheet, useToast } from "@ampm/ui";

import { useKeptFlag } from "@/lib/kept-state";

/**
 * Lets whoever asked take their request back until it is finished, and asks them first (§7, D-320). Nothing for
 * the other of the family, or once AMPM has finished it.
 */
export function RequestWithdraw({ request }: { readonly request: ClientRequestDetail }) {
  const toast = useToast();
  const withdraw = useWithdrawRequest(request.id);
  const [isAsking, setIsAsking] = useKeptFlag(`withdraw-request-${request.id}`);
  if (!request.canWithdraw) return null;
  const run = (): void =>
    withdraw.mutate(undefined, {
      onError: (error) =>
        toast.show({
          title: isAppError(error) ? error.message : "We couldn’t take it back. Try again.",
          tone: "danger",
        }),
      onSettled: () => setIsAsking(false),
    });
  return (
    <>
      <Button
        variant="link"
        size="sm"
        onPress={() => setIsAsking(true)}
        className="self-start"
        testID="request-withdraw"
      >
        Take this request back
      </Button>
      <ConfirmSheet
        open={isAsking}
        onClose={() => setIsAsking(false)}
        title="Take this request back?"
        description="AMPM stops working on it. You can ask for it again whenever you like."
        confirmLabel="Take it back"
        destructive
        loading={withdraw.isPending}
        onConfirm={run}
        testID="request-withdraw-sheet"
      />
    </>
  );
}
