import { useState } from "react";

import { useChangeAccountAccess } from "@ampm/api-client";
import { isAppError, type AccountStandingView } from "@ampm/core";
import { Button, ConfirmSheet, Text, useToast } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { accountDay } from "./accounts.format";
import { PauseAccountSheet } from "./pause-account-sheet";

interface ReopenProps {
  readonly account: AccountStandingView;
  readonly open: boolean;
  readonly onClose: () => void;
}

/** Asks before opening a paused account: its people are told as soon as it opens. */
function ReopenConfirm({ account, open, onClose }: ReopenProps) {
  const toast = useToast();
  const change = useChangeAccountAccess(account.id);
  const confirm = (): void => {
    if (change.isPending) return;
    change.mutate(
      { verb: "reinstate" },
      {
        onSuccess: () => {
          toast.show({ title: "Account open again", tone: "success" });
          onClose();
        },
        onError: (error) =>
          toast.show({
            title: isAppError(error) ? error.message : "We couldn’t open the account",
            tone: "danger",
          }),
      },
    );
  };
  return (
    <ConfirmSheet
      open={open}
      onClose={onClose}
      title={`Open ${account.name}’s account again?`}
      description="They can sign in again straight away, and we tell them so."
      confirmLabel="Open the account"
      loading={change.isPending}
      onConfirm={confirm}
      testID="reopen-account"
    />
  );
}

/** What the account's state means for the people on it, and since when and why it is paused. */
function Standing({ account }: { readonly account: AccountStandingView }) {
  if (account.status !== "suspended")
    return <Text className="text-md">Everyone on this account can sign in.</Text>;
  return (
    <>
      <Text className="text-md">
        Nobody on this account can sign in. Everything they saved is kept.
      </Text>
      <FactRows
        items={[
          {
            key: "account-paused",
            label: "Paused",
            value: account.suspendedAt ? accountDay(account.suspendedAt) : null,
            detail: account.suspendReason ?? "No reason given",
          },
        ]}
      />
    </>
  );
}

export interface AccountAccessProps {
  readonly account: AccountStandingView;
  /** Whether the reader may pause it (`useCanPauseAccount`); anyone else sees only why it is paused. */
  readonly canPause: boolean;
}

/**
 * Whether a client's people can sign in (Flow 12, D-267): the Super Admin and Finance pause the account
 * with a reason and open it again; everyone else who may read it sees that it is paused and why, and
 * nothing while it is open. A demo is ended from its lead, so it has no such panel.
 *
 *   <AccountAccess account={account} canPause={canPause} />
 */
export function AccountAccess({ account, canPause }: AccountAccessProps) {
  const [asking, setAsking] = useState<"pause" | "reopen" | null>(null);
  const isPaused = account.status === "suspended";
  if (account.isDemo || account.status === "closed" || (!isPaused && !canPause)) return null;
  const close = (): void => setAsking(null);
  return (
    <Panel title="Signing in" testID="account-access">
      <Standing account={account} />
      {canPause ? (
        <Button
          variant="secondary"
          fullWidth
          onPress={() => setAsking(isPaused ? "reopen" : "pause")}
          testID={isPaused ? "account-reopen" : "account-pause"}
        >
          {isPaused ? "Open the account" : "Pause the account"}
        </Button>
      ) : null}
      <PauseAccountSheet account={account} open={asking === "pause"} onClose={close} />
      <ReopenConfirm account={account} open={asking === "reopen"} onClose={close} />
    </Panel>
  );
}
