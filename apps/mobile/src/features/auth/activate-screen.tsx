import { SignInLayout } from "@ampm/ui";

import { ActivationCard } from "./activation-card";
import { useAccountActivation } from "./use-account-activation";

/**
 * Account activation, where the invitation email's link lands (`/activate?token=…`: the `staff.invite`
 * and `client.invite` templates). It wears the sign-in page's arrangement, since no board draws it: "Welcome
 * aboard" over the one action. Signed out and outside both chromes (`chrome-audience.ts`).
 *
 *   <ActivateScreen inviteToken={token} />
 */
export function ActivateScreen({ inviteToken }: { readonly inviteToken: string | undefined }) {
  const activation = useAccountActivation(inviteToken);
  return (
    <SignInLayout
      testID="activate"
      audience="client"
      title="Welcome aboard"
      subtitle="You’ve been invited to AMPM. Activate your account, and you’re in."
    >
      <ActivationCard activation={activation} />
    </SignInLayout>
  );
}
