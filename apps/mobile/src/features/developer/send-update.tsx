import { useState } from "react";

import { startUpdateJob } from "@ampm/core";
import { Button, Input, Sheet, Stack, Text } from "@ampm/ui";

import { useStartJob } from "./use-start-job";

/** What changed, in the words the phones' own history shows. */
function UpdateForm({ job }: { readonly job: ReturnType<typeof useStartJob> }) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string>();
  const submit = (): void => {
    const body = startUpdateJob.safeParse({ kind: "app_update", message: message.trim() });
    if (!body.success) return setError(body.error.issues[0]?.message);
    job.start(body.data);
  };
  return (
    <Stack gap={4}>
      <Text tone="muted">
        Every phone with the app gets the version that is live now, the next time it is opened.
        Nobody has to install anything.
      </Text>
      <Input
        label="What changed"
        required
        value={message}
        onChangeText={(next) => {
          setMessage(next);
          setError(undefined);
        }}
        placeholder="e.g. The calendar opens on today"
        helpText="For the list on this page. People don’t see it"
        errorText={error}
        maxLength={200}
        testID="developer-update-message"
      />
      <Button fullWidth loading={job.isStarting} onPress={submit} testID="developer-update-send">
        Send it
      </Button>
    </Stack>
  );
}

/** Sends the live version to the apps on people's phones, without a new app. */
export function SendUpdate({ isDisabled }: { readonly isDisabled: boolean }) {
  const job = useStartJob();
  return (
    <>
      <Button icon="send" disabled={isDisabled} onPress={job.ask} testID="developer-update">
        Send an update to phones
      </Button>
      <Sheet
        open={job.isOpen}
        onClose={job.close}
        title="Send an update to phones"
        testID="developer-update-sheet"
      >
        <UpdateForm job={job} />
      </Sheet>
    </>
  );
}
