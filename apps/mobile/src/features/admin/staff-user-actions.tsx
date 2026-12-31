import { useState } from "react";

import {
  useReinviteStaffUser,
  useResetStaffAuthenticator,
  useSetStaffUserStatus,
} from "@ampm/api-client";
import type { StaffUserView } from "@ampm/core";
import { Button, ConfirmSheet, Stack, Text, useToast } from "@ampm/ui";

import { Panel } from "@/components/panel";
import type { CodeAgain } from "@/components/use-code-again";

import { AccessQuestion } from "./access-question";
import { inviteToast, refusalReason } from "./admin.format";

type Confirm = "disable" | "enable" | "reset" | null;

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
      <Button variant="secondary" fullWidth onPress={onEnable} testID="enable-account">
        Turn the account back on
      </Button>
    );
  }
  if (user.status === "locked") {
    return (
      <Text>
        Locked after too many wrong tries. Reset their sign-in if they have lost their phone.
      </Text>
    );
  }
  return (
    <Stack gap={2}>
      {user.inviteFailed ? (
        <Text>
          {`The invite to ${user.email} didn’t arrive. Check the address, then send it again.`}
        </Text>
      ) : null}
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

/** The code that goes along, and what puts a refused one on its field, as `AccessQuestion` gives them. */
type WithCode = (code: { readonly code?: string }, isShown: CodeAgain["refused"]) => void;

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
    invited: (sent: StaffUserView): void => {
      toast.show(inviteToast(sent));
      close();
    },
  };
}

type Outcomes = ReturnType<typeof useOutcomes>;

/** The two that let somebody in, each with the code: turning the account back on, and resetting the sign-in. */
function useLettingIn(user: StaffUserView, { done, failed, invited }: Outcomes) {
  const setStatus = useSetStaffUserStatus(user.id);
  const resetMfa = useResetStaffAuthenticator(user.id);
  /** A refused code goes on its field and leaves the question open; anything else is said as ever. */
  const refused = (isShown: CodeAgain["refused"], title: string) => (error: unknown) => {
    if (!isShown(error)) failed(title)(error);
  };
  const enable: WithCode = (code, isShown) =>
    setStatus.mutate(
      { status: "active", ...code },
      {
        // Someone who had never set up is invited again instead: there is no password to come back to.
        onSuccess: (now) =>
          now.status === "invited" ? invited(now) : done("Account turned back on")(),
        onError: refused(isShown, "We couldn’t turn the account back on"),
      },
    );
  // Clears the authenticator and recovery codes and signs the account out everywhere (D-142).
  const resetAuthenticator: WithCode = (code, isShown) =>
    resetMfa.mutate(code, {
      onSuccess: done("Sign-in reset, and a new invite sent"),
      onError: refused(isShown, "We couldn’t reset their sign-in"),
    });
  const isPending = setStatus.isPending || resetMfa.isPending;
  return { enable, resetAuthenticator, isPending };
}

/** The management mutations and their toasts, kept out of the view so each function stays small. */
function useStaffUserActions(user: StaffUserView) {
  const setStatus = useSetStaffUserStatus(user.id);
  const reinvite = useReinviteStaffUser(user.id);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const outcomes = useOutcomes(() => setConfirm(null));
  const { done, failed, invited } = outcomes;
  return {
    ...{ confirm, setConfirm, lettingIn: useLettingIn(user, outcomes) },
    statusPending: setStatus.isPending || reinvite.isPending,
    disable: (): void =>
      setStatus.mutate(
        { status: "disabled" },
        {
          onSuccess: done("Account turned off"),
          onError: failed("We couldn’t turn the account off"),
        },
      ),
    resend: (): void =>
      reinvite.mutate(undefined, {
        onSuccess: invited,
        onError: failed("We couldn’t send the invite"),
      }),
  };
}

interface QuestionsProps {
  readonly user: StaffUserView;
  readonly actions: ReturnType<typeof useStaffUserActions>;
}

/** The steps that ask first: turning the account off or back on, and resetting the sign-in. */
function StaffUserConfirmSheets({ user, actions }: QuestionsProps) {
  const close = (): void => actions.setConfirm(null);
  return (
    <>
      <ConfirmSheet
        open={actions.confirm === "disable"}
        onClose={close}
        destructive
        title={`Turn off ${user.name}’s account?`}
        description="They’re signed out on every device straight away. You can turn the account back on later."
        confirmLabel="Turn the account off"
        loading={actions.statusPending}
        onConfirm={actions.disable}
        testID="confirm-disable"
      />
      <LettingInQuestions user={user} actions={actions} />
    </>
  );
}

/** The two of them that ask for the code as well. */
function LettingInQuestions({ user, actions }: QuestionsProps) {
  const { confirm, lettingIn } = actions;
  const close = (): void => actions.setConfirm(null);
  return (
    <>
      <AccessQuestion
        open={confirm === "enable"}
        onClose={close}
        title={`Turn ${user.name}’s account back on?`}
        description="They can sign in again, and open what they could before."
        confirmLabel="Turn the account back on"
        loading={lettingIn.isPending}
        onConfirm={lettingIn.enable}
        testID="confirm-enable"
      />
      <AccessQuestion
        open={confirm === "reset"}
        onClose={close}
        destructive
        title={`Reset ${user.name}’s sign-in?`}
        description="They’re signed out on every device, and their password, code and recovery codes are cleared. We email them a new invite to set them up again."
        confirmLabel="Reset their sign-in"
        loading={lettingIn.isPending}
        onConfirm={lettingIn.resetAuthenticator}
        testID="confirm-reset"
      />
    </>
  );
}

/**
 * What a Super Admin can do about a person's sign-in (Admin-People): invite again, turn the account off
 * or back on, and reset the code when a phone is lost. All but the invite ask first, and turning on and resetting
 * ask for the reader's own authenticator code too (D-447); each outcome is a toast.
 *
 *   <StaffUserActions user={user} />
 */
export function StaffUserActions({ user }: { readonly user: StaffUserView }) {
  const actions = useStaffUserActions(user);
  const { setConfirm, statusPending, resend } = actions;
  return (
    <Panel title="Their sign-in" testID="staff-user-actions">
      <Stack gap={2}>
        <StatusAction
          user={user}
          onDisable={() => setConfirm("disable")}
          onEnable={() => setConfirm("enable")}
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
