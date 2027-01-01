import { useRouter } from "expo-router";
import { useState } from "react";

import { Button, Row, SegmentedControl, SignInLayout, useSignInLayoutMode } from "@ampm/ui";

import { useAreaAhead } from "@/areas/use-area-ahead";

import { AccessHelpLink } from "./access-help-link";
import { ClientSignInForm } from "./client-sign-in-form";
import { codeWords } from "./code-words";
import { NewHere } from "./new-here";
import { StaffSignInScreen } from "./staff-sign-in-screen";
import { useAmpmClientSignIn, type AmpmClientSignIn } from "./use-ampm-client-sign-in";
import { useAmpmSignIn } from "./use-ampm-sign-in";
import { WELCOME } from "./welcome-words";

/** Who is signing in: a client by a code (where the screen opens), or the AMPM team. */
type Audience = "client" | "team";

const AUDIENCES = [
  { value: "client", label: "Client" },
  { value: "team", label: "AMPM team" },
] as const satisfies readonly { readonly value: Audience; readonly label: string }[];

interface ClientSignInScreenProps {
  readonly signIn: AmpmClientSignIn;
  readonly onTeamSignIn: () => void;
}

/** Who signs in here, over the title at a desk; a phone has the team's way in under the form. */
function WhoSignsIn({ onTeamSignIn }: Pick<ClientSignInScreenProps, "onTeamSignIn">) {
  return (
    <SegmentedControl
      options={AUDIENCES}
      value="client"
      onChange={(value) => {
        if (value === "team") onTeamSignIn();
      }}
      fullWidth
      accessibilityLabel="Who is signing in"
      testID="sign-in-audience"
    />
  );
}

/** After the first form: what someone new does, help and, where nothing over the title says it, the team's way in. */
function AddressAside({ onTeamSignIn }: Pick<ClientSignInScreenProps, "onTeamSignIn">) {
  const isDesk = useSignInLayoutMode() === "split";
  return (
    <>
      <NewHere />
      <Row justify="between" wrap>
        <AccessHelpLink label="Need access? Contact AMPM" />
        {isDesk ? null : (
          <Button
            variant="link"
            size="sm"
            accessibilityHint="Sign in with your work email, password and authenticator"
            onPress={onTeamSignIn}
          >
            AMPM team sign-in
          </Button>
        )}
      </Row>
    </>
  );
}

/** What the first form asks for. */
const ASKS_FOR = {
  phone: "Type the mobile number AMPM has for you. We’ll send you a code.",
  email: "Type the email AMPM has for you. We’ll send you a code.",
} as const;

/** A client's sign-in: the mobile or the email AMPM has on file, then the code sent to them. */
function ClientSignInScreen({ signIn, onTeamSignIn }: ClientSignInScreenProps) {
  const { sent, address } = signIn;
  const mode = useSignInLayoutMode();
  return (
    <SignInLayout
      testID="sign-in"
      audience="client"
      welcome={WELCOME}
      above={!sent && mode === "split" ? <WhoSignsIn onTeamSignIn={onTeamSignIn} /> : undefined}
      title="Welcome back"
      subtitle={sent ? codeWords(sent.by, address.kind) : ASKS_FOR[address.kind]}
      // The code step has its own way back (Change); the way across belongs with the first form.
      aside={
        sent ? (
          <AccessHelpLink label="No code? Contact AMPM" />
        ) : (
          <AddressAside onTeamSignIn={onTeamSignIn} />
        )
      }
    >
      <ClientSignInForm signIn={signIn} />
    </SignInLayout>
  );
}

/**
 * AMPM's own sign-in (`EXPO_PUBLIC_IDENTITY_PROVIDER=ampm`, D-142, D-147). It opens on the client's page:
 * the mobile or the email AMPM has on file, then the 6-digit code sent to both (D-442). "AMPM team", over the title at a desk and
 * under the form on a phone, switches to the staff page (the work email and password, then the authenticator code or a spare
 * code, with a forgotten-password link), and "I’m a client" there switches back. Both sign-ins keep
 * their state above the switch, so going across and back keeps what was typed.
 */
export function AmpmSignInScreen() {
  const router = useRouter();
  const [audience, setAudience] = useState<Audience>("client");
  const team = useAmpmSignIn();
  const client = useAmpmClientSignIn();
  useAreaAhead(audience === "team" ? "staff" : "client");
  if (audience === "client") {
    return <ClientSignInScreen signIn={client} onTeamSignIn={() => setAudience("team")} />;
  }
  return (
    <StaffSignInScreen
      session={team}
      onForgot={() => {
        router.push("/forgot-password");
      }}
      onClientSignIn={() => setAudience("client")}
    />
  );
}
