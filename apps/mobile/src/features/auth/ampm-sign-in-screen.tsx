import { useRouter } from "expo-router";
import { useState } from "react";

import { Button, Row, SignInLayout } from "@ampm/ui";

import { useAreaAhead } from "@/areas/use-area-ahead";

import { AccessHelpLink } from "./access-help-link";
import { ClientSignInForm } from "./client-sign-in-form";
import { codeWords } from "./code-words";
import { NewHereCard } from "./new-here-card";
import { StaffSignInScreen } from "./staff-sign-in-screen";
import { useAmpmClientSignIn, type AmpmClientSignIn } from "./use-ampm-client-sign-in";
import { useAmpmSignIn } from "./use-ampm-sign-in";

/** Who is signing in: a client by a code (where the screen opens), or the AMPM team. */
type Audience = "client" | "team";

interface ClientSignInScreenProps {
  readonly signIn: AmpmClientSignIn;
  readonly onTeamSignIn: () => void;
}

/** After the first form: what someone new does, help, and the team's way in. */
function AddressAside({ onTeamSignIn }: Pick<ClientSignInScreenProps, "onTeamSignIn">) {
  return (
    <>
      <NewHereCard />
      <Row justify="between" wrap>
        <AccessHelpLink label="Need access? Contact AMPM" />
        <Button
          variant="link"
          size="sm"
          accessibilityHint="Sign in with your work email, password and authenticator"
          onPress={onTeamSignIn}
        >
          AMPM team sign-in
        </Button>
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
  return (
    <SignInLayout
      testID="sign-in"
      audience="client"
      title="Welcome back"
      subtitle={sent ? codeWords(sent.by, address.kind) : ASKS_FOR[address.kind]}
      // The code step has its own way back (Change); the way across belongs with the first form.
      aside={
        sent ? (
          <AccessHelpLink label="No code? Contact AMPM" className="self-center" />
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
 * the mobile or the email AMPM has on file, then the 6-digit code sent to both (D-442). "AMPM team sign-in" under the form
 * switches to the staff page (the work email and password, then the authenticator code or a spare
 * code, with a forgotten-password link), and "Client sign-in" there switches back. Both sign-ins keep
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
