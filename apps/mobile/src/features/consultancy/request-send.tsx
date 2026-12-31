import { Button, Text } from "@ampm/ui";
import { View } from "react-native";

import type { RequestFormProps } from "./request-form.types";

/**
 * The page's one filled action, the request to AMPM or the chat about a place, over what is still missing; and
 * keeping it for later (help choosing has nothing to save).
 */
export function RequestSend({ form }: RequestFormProps) {
  return (
    <View className="gap-1.5">
      {form.needs ? (
        <Text className="pb-1.5 text-center text-sm" testID="request-note">
          {form.needs}
        </Text>
      ) : null}
      <Button
        size="lg"
        fullWidth
        onPress={form.send}
        disabled={!form.canSend}
        loading={form.isSending}
        testID="request-send"
      >
        {form.state.target.kind === "choose" ? "Start the chat" : "Send to AMPM"}
      </Button>
      {form.saveDraft ? (
        <Button
          variant="link"
          size="sm"
          onPress={form.saveDraft}
          loading={form.isSaving}
          disabled={!form.canSend}
          className="self-center"
          testID="request-save-draft"
        >
          Save for later
        </Button>
      ) : null}
    </View>
  );
}
