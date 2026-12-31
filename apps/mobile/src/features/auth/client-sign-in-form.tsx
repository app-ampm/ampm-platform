import { Button, Checkbox, Stack } from "@ampm/ui";

import { ClientAddressField } from "./client-address-field";
import { ClientCodeStep } from "./client-code-step";
import type { AmpmClientSignIn } from "./use-ampm-client-sign-in";

/**
 * Stay signed in here for 30 days. Offered with the address and again with the code: a code that fills
 * itself in from the message signs in at once, so the choice has to be there before it arrives.
 */
function RememberDevice({ signIn }: { readonly signIn: AmpmClientSignIn }) {
  return (
    <Checkbox
      label="Remember this device"
      description="Stay signed in here for 30 days. Leave it off on a shared device."
      checked={signIn.rememberDevice}
      onCheckedChange={signIn.setRememberDevice}
      testID="remember-device"
    />
  );
}

/** The first step: the mobile or the email, then the one gold action. */
function AddressForm({ signIn }: { readonly signIn: AmpmClientSignIn }) {
  return (
    <Stack gap={5}>
      <ClientAddressField
        address={signIn.address}
        errorText={signIn.formError}
        onSubmitEditing={signIn.sendCode}
      />
      <RememberDevice signIn={signIn} />
      <Button
        fullWidth
        size="lg"
        loading={signIn.sending}
        disabled={!signIn.address.hasText}
        onPress={signIn.sendCode}
      >
        Send me a code
      </Button>
    </Stack>
  );
}

/**
 * The client's side of AMPM's own sign-in (D-147, D-442, AUTH-06): the mobile or the email AMPM has on file and
 * "Send me a code", then the code step, where the code shows on screen only when nothing could carry it. The website
 * opens a demo, AMPM sets up every client account. The screen holds the state (`useAmpmClientSignIn`), so a
 * switch to the team's sign-in and back keeps what was typed.
 *
 *   <ClientSignInForm signIn={useAmpmClientSignIn()} />
 */
export function ClientSignInForm({ signIn }: { readonly signIn: AmpmClientSignIn }) {
  if (!signIn.sent) return <AddressForm signIn={signIn} />;
  return (
    <ClientCodeStep
      step={signIn}
      sent={signIn.sent}
      delivery="sent"
      destination={signIn.sentTo}
      verifyLabel="Verify and sign in"
    >
      <RememberDevice signIn={signIn} />
    </ClientCodeStep>
  );
}
