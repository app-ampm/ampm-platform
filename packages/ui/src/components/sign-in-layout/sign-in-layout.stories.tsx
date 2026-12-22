import type { ReactNode } from "react";
import { View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { defineStories } from "../../stories/define";
import { Button } from "../button";
import { Input } from "../input";
import { Link } from "../link";
import { Stack } from "../layout";
import { OtpInput } from "../otp-input";
import { Stepper } from "../stepper";
import { SignInLayout } from "./sign-in-layout";
import { useSignInLayoutMode } from "./use-sign-in-layout-mode";

const noop = () => undefined;

// A story frame is not a device: no notch, no home indicator.
const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

function Frame({ children }: { readonly children: ReactNode }) {
  return (
    <SafeAreaInsetsContext.Provider value={NO_INSETS}>
      <View className="h-96 overflow-hidden rounded-2xl">{children}</View>
    </SafeAreaInsetsContext.Provider>
  );
}

function MobileForm() {
  return (
    <Stack gap={5}>
      <Input
        label="Mobile"
        size="lg"
        prefix="+91"
        value=""
        onChangeText={noop}
        placeholder="e.g. 98765 43210"
      />
      <Button fullWidth size="lg" onPress={noop}>
        Text me a code
      </Button>
    </Stack>
  );
}

function CodeForm() {
  const mode = useSignInLayoutMode();
  return (
    <Stack gap={5}>
      <OtpInput
        hideLabel
        look={mode === "phone" ? "boxes" : "field"}
        value="482"
        onChangeText={noop}
      />
      <Button fullWidth size="lg" disabled>
        Continue
      </Button>
    </Stack>
  );
}

export const stories = defineStories({
  title: "SignInLayout",
  stories: [
    {
      name: "A client: the lake beside the form, the peacock over a paper sheet on a phone",
      render: () => (
        <Frame>
          <SignInLayout
            audience="client"
            title="Welcome back"
            subtitle="Type the mobile number AMPM has for you. We’ll text you a code."
            aside={
              <Link href="/gallery" variant="standalone">
                Can’t sign in?
              </Link>
            }
          >
            <MobileForm />
          </SignInLayout>
        </Frame>
      ),
    },
    {
      name: "The team: the palace at night beside the form, the fort over a night sheet on a phone",
      render: () => (
        <Frame>
          <SignInLayout
            audience="team"
            title="Add AMPM to your phone"
            subtitle="Scan this with an authenticator app, then type the six numbers it shows."
            steps={
              <Stepper
                orientation="inline"
                current={1}
                steps={[
                  { key: "password", label: "Password" },
                  { key: "phone", label: "Phone" },
                  { key: "codes", label: "Spare codes" },
                ]}
              />
            }
          >
            <CodeForm />
          </SignInLayout>
        </Frame>
      ),
    },
  ],
});
