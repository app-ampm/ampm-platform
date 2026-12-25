import { useState } from "react";
import { View } from "react-native";

import { Button, copyText, politeLiveRegion, Stack, Text } from "@ampm/ui";

export interface LinkToCopyProps {
  readonly url: string;
  readonly testID: string;
}

/**
 * A link to give somebody: its words, to select, and a button that copies it where the browser can.
 *
 *   <LinkToCopy url={link.url} testID="household-link" />
 */
export function LinkToCopy({ url, testID }: LinkToCopyProps) {
  const [copied, setCopied] = useState<boolean | null>(null);
  const copy = copyText;
  return (
    <Stack gap={2}>
      <View className="rounded bg-surface-inset px-3.5 py-3">
        <Text variant="data" selectable testID={`${testID}-url`}>
          {url}
        </Text>
      </View>
      {copy ? (
        <Button
          variant="secondary"
          icon="copy"
          fullWidth
          onPress={() => void copy(url).then(setCopied)}
          testID={`${testID}-copy`}
        >
          Copy the link
        </Button>
      ) : null}
      {copied === null ? null : (
        <Text variant="bodySmall" tone={copied ? "body" : "alert"} {...politeLiveRegion()}>
          {copied ? "Link copied." : "Could not copy it. Select the link above and copy it."}
        </Text>
      )}
    </Stack>
  );
}
