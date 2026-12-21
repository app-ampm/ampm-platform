import { Button, Stack, Toggle } from "@ampm/ui";

import { ClientCodeStep, displayMobile } from "./client-code-step";
import { MobileNumberField } from "./mobile-number-field";
import type { AmpmClientSignIn } from "./use-ampm-client-sign-in";

/**
 * Stay signed in here for 30 days. Offered with the number and again with the code: a code that fills
 * itself in from the text signs in at once, so the choice has to be there before it arrives.
 */
function RememberDevice({ signIn }: { readonly signIn: AmpmClientSignIn }) {
  return (
    <Toggle
      label="Remember this device"
      description="Stay signed in here for 30 days. Leave it off on a shared device."
      value={signIn.rememberDevice}
      onValueChange={signIn.setRememberDevice}
      testID="remember-device"
    />
  );
}

/** The first step: the mobile, then the one gold action. */
function MobileForm({ signIn }: { readonly signIn: AmpmClientSignIn }) {
  return (
    <Stack gap={5}>
      <MobileNumberField
        value={signIn.phone}
        onChangeText={signIn.setPhone}
        errorText={signIn.formError}
        onSubmitEditing={signIn.sendCode}
      />
      <RememberDevice signIn={signIn} />
      <Button
        fullWidth
        size="lg"
        loading={signIn.sending}
        disabled={!signIn.canSend}
        onPress={signIn.sendCode}
      >
        Text me a code
      </Button>
    </Stack>
  );
}

/**
 * The client's side of AMPM's own sign-in (D-147, AUTH-06): the mobile AMPM has on file and "Text me a
 * code", then the code step, where the code also shows on screen while SMS delivery is not live. No
 * sign-up (A-13): AMPM sets up every client account. The screen holds the state (`useAmpmClientSignIn`),
 * so a switch to the team's sign-in and back keeps the typed number.
 *
 *   <ClientSignInForm signIn={useAmpmClientSignIn()} />
 */
export function ClientSignInForm({ signIn }: { readonly signIn: AmpmClientSignIn }) {
  if (!signIn.sent) return <MobileForm signIn={signIn} />;
  return (
    <ClientCodeStep
      step={signIn}
      sent={signIn.sent}
      delivery="sms"
      destination={displayMobile(signIn.phone)}
    >
      <RememberDevice signIn={signIn} />
    </ClientCodeStep>
  );
}
