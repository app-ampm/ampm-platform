import { useTeamClosingStatement } from "@ampm/api-client";
import type { FinalAccount } from "@ampm/core";
import { Button, NumberedList, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { useOpenLink } from "@/features/hotels-admin/use-open-link";

import { stepsAhead, STEP_LABEL, type AccountStep, type AccountSteps } from "./account-steps";

export interface AccountNextProps {
  readonly projectId: string;
  readonly account: FinalAccount;
  readonly steps: AccountSteps;
  readonly onStep: (step: AccountStep) => void;
}

function StatementButton({ projectId }: Pick<AccountNextProps, "projectId">) {
  const link = useTeamClosingStatement(projectId);
  const open = useOpenLink(link.isPending, (callbacks) => link.mutate(undefined, callbacks));
  return (
    <Button
      variant="secondary"
      size="lg"
      fullWidth
      loading={link.isPending}
      onPress={open}
      testID="account-statement"
    >
      See the statement
    </Button>
  );
}

function StepButtons({ projectId, account, steps: { main, canGoBack }, onStep }: AccountNextProps) {
  const hasStatement = account.status !== "draft";
  if (!main && !hasStatement && !canGoBack) return null;
  return (
    <Stack gap={2.5} className="pt-2">
      {main ? (
        <Button size="lg" fullWidth onPress={() => onStep(main)} testID={`account-${main}`}>
          {STEP_LABEL[main]}
        </Button>
      ) : null}
      {hasStatement ? <StatementButton projectId={projectId} /> : null}
      {canGoBack ? (
        <Button
          variant="link"
          size="sm"
          className="self-start"
          onPress={() => onStep("back")}
          testID="account-back"
        >
          {account.status === "approved" ? "Take the approval back" : "Send it back"}
        </Button>
      ) : null}
    </Stack>
  );
}

/**
 * What comes next for a wedding's final account and who does it (AFinal's "Then what?"), and once it is approved the
 * statement its family has.
 *
 *   <AccountNext {...{ projectId, account, steps }} onStep={setStep} />
 */
export function AccountNext(props: AccountNextProps) {
  const { account, steps } = props;
  const ahead = stepsAhead(account, steps);
  return (
    <Panel title={ahead.length > 0 ? "Then what?" : "The family’s statement"} testID="account-next">
      {ahead.length > 0 ? (
        <NumberedList items={ahead} />
      ) : (
        <Text className="text-md">They can open it: one page, with nothing of what we paid.</Text>
      )}
      <StepButtons {...props} />
    </Panel>
  );
}
