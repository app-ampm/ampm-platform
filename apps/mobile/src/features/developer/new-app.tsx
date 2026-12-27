import type { AppPlatform } from "@ampm/core";
import { Button, ConfirmSheet } from "@ampm/ui";

import { PLATFORM_WORDS } from "./updates.words";
import { useStartJob } from "./use-start-job";

const WHERE_IT_GOES: Readonly<Record<AppPlatform, string>> = {
  ios: "Expo makes the app from the version that is live now and hands it to TestFlight, where Apple looks at it. That takes an hour or so. Your testers then install it from there.",
  android:
    "Expo makes the app from the version that is live now. In half an hour or so its page on expo.dev has the file to install.",
};

export interface NewAppProps {
  readonly platform: AppPlatform;
  readonly isDisabled: boolean;
}

/** Has Expo make a new app, for when an update isn't enough. It counts towards Expo's monthly allowance, so it asks. */
export function NewApp({ platform, isDisabled }: NewAppProps) {
  const job = useStartJob();
  const name = `new ${PLATFORM_WORDS[platform]} app`;
  return (
    <>
      <Button
        variant="secondary"
        icon="smartphone"
        disabled={isDisabled}
        onPress={job.ask}
        testID={`developer-build-${platform}`}
      >
        {`Make a ${name}`}
      </Button>
      <ConfirmSheet
        open={job.isOpen}
        onClose={job.close}
        title={`Make a ${name}?`}
        description={`${WHERE_IT_GOES[platform]} Each one counts towards the number Expo makes a month.`}
        confirmLabel="Make it"
        loading={job.isStarting}
        onConfirm={() => job.start({ kind: "app_build", platform })}
        testID={`developer-build-${platform}-sheet`}
      />
    </>
  );
}
