import { useState } from "react";

import {
  useReinviteStaffUser,
  useResetStaffAuthenticator,
  useSetStaffUserStatus,
} from "@ampm/api-client";
import type { StaffUserView } from "@ampm/core";
import { Button, ConfirmSheet, Stack, Text, useToast } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { inviteToast, refusalReason } from "./admin.format";

type Confirm = "disable" | "reset" | null;

interface StatusActionProps {
  readonly user: StaffUserView;
  readonly onDisable: () => void;
  readonly onEnable: () => void;
  readonly onResend: () => void;
  readonly pending: boolean;
}

/** What the account's state allows: turn it back on, wait out a lock, or invite again and turn it off. */
function StatusAction({ user, onDisable, onEnable, onResend, pending }: StatusActionProps) {
  if (user.status === "disabled") {
    return (
      <Button
        variant="highlight"
        fullWidth
        loading={pending}
        onPress={onEnable}
        testID="enable-account"
      >
        Turn the account back on
      </Button>
    );
  }
  if (user.status === "locked") {
    return (
      <Text tone="muted">
        Locked after too many wrong tries. Reset their sign-in if they have lost their phone.
      </Text>
    );
  }
  return (
    <Stack gap={2}>
      {user.status === "invited" ? (
        <Button
          variant="secondary"
          fullWidth
          loading={pending}
          onPress={onResend}
          testID="resend-invite"
        >
          Send the invite again
        </Button>
      ) : null}
      <Button variant="destructive" fullWidth onPress={onDisable} testID="disable-account">
        Turn the account off
      </Button>
    </Stack>
  );
}

/** What each change says once it is through, was refused, or sent an invite; each closes the question. */
function useOutcomes(close: () => void) {
  const toast = useToast();
  return {
    done: (title: string) => (): void => {
      toast.show({ title, tone: "success" });
      close();
    },
    failed:
      (title: string) =>
      (error: unknown): void => {
        toast.show({ title: refusalReason(error, title), tone: "danger" });
        close();
      },
    invited: (sent: StaffUserView): void => void toast.show(inviteToast(sent)),
  };
}

/** The management mutations and their toasts, kept out of the view so each function stays small. */
function useStaffUserActions(user: StaffUserView) {
  const setStatus = useSetStaffUserStatus(user.id);
  const resetMfa = useResetStaffAuthenticator(user.id);
  const reinvite = useReinviteStaffUser(user.id);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const { done, failed, invited } = useOutcomes(() => setConfirm(null));
  return {
    confirm,
    setConfirm,
    statusPending: setStatus.isPending || reinvite.isPending,
    resetPending: resetMfa.isPending,
    disable: (): void =>
      setStatus.mutate(
        { status: "disabled" },
        {
          onSuccess: done("Account turned off"),
          onError: failed("We couldn’t turn the account off"),
        },
      ),
    enable: (): void =>
      setStatus.mutate(
        { status: "active" },
        {
          // Someone who had never set up is invited again instead: there is no password to come back to.
          onSuccess: (now) =>
            now.status === "invited" ? invited(now) : done("Account turned back on")(),
          onError: failed("We couldn’t turn the account back on"),
        },
      ),
    // Clears the authenticator and recovery codes and signs the account out everywhere (D-142).
    resetAuthenticator: (): void =>
      resetMfa.mutate(undefined, {
        onSuccess: done("Sign-in reset, and a new invite sent"),
        onError: failed("We couldn’t reset their sign-in"),
      }),
    resend: (): void =>
      reinvite.mutate(undefined, {
        onSuccess: invited,
        onError: failed("We couldn’t send the invite"),
      }),
  };
}

/** The two steps that ask first: turning the account off, and resetting the sign-in. */
function StaffUserConfirmSheets({
  user,
  actions,
}: {
  readonly user: StaffUserView;
  readonly actions: ReturnType<typeof useStaffUserActions>;
}) {
  const { confirm, setConfirm, statusPending, resetPending, disable, resetAuthenticator } = actions;
  const close = (): void => setConfirm(null);
  return (
    <>
      <ConfirmSheet
        open={confirm === "disable"}
        onClose={close}
        destructive
        title={`Turn off ${user.name}’s account?`}
        description="They’re signed out on every device straight away. You can turn the account back on later."
        confirmLabel="Turn the account off"
        loading={statusPending}
        onConfirm={disable}
        testID="confirm-disable"
      />
      <ConfirmSheet
        open={confirm === "reset"}
        onClose={close}
        destructive
        title={`Reset ${user.name}’s sign-in?`}
        description="They’re signed out on every device, and their password, code and recovery codes are cleared. We email them a new invite to set them up again."
        confirmLabel="Reset their sign-in"
        loading={resetPending}
        onConfirm={resetAuthenticator}
        testID="confirm-reset"
      />
    </>
  );
}

/**
 * What a Super Admin can do about a person's sign-in (Admin-People): invite again, turn the account off
 * or back on, and reset the code when a phone is lost. Turning off and resetting ask first; each outcome
 * is a toast.
 *
 *   <StaffUserActions user={user} />
 */
export function StaffUserActions({ user }: { readonly user: StaffUserView }) {
  const actions = useStaffUserActions(user);
  const { setConfirm, statusPending, enable, resend } = actions;
  return (
    <Panel title="Their sign-in" testID="staff-user-actions">
      <Stack gap={2}>
        <StatusAction
          user={user}
          onDisable={() => setConfirm("disable")}
          onEnable={enable}
          onResend={resend}
          pending={statusPending}
        />
        {user.mfaEnabled ? (
          <Button
            variant="secondary"
            fullWidth
            onPress={() => setConfirm("reset")}
            testID="reset-authenticator"
          >
            Reset their sign-in
          </Button>
        ) : null}
      </Stack>
      <StaffUserConfirmSheets user={user} actions={actions} />
    </Panel>
  );
}
