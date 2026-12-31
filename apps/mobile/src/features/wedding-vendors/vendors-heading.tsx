import type { VendorOptionItem, WeddingProjectStaffView } from "@ampm/core";
import { Button, Callout, Row, Stack, Text } from "@ampm/ui";
import { View } from "react-native";

import { RemindAboutVendors } from "./remind-about-vendors";
import { useVendorOptionPermissions } from "./use-vendor-option-permissions";
import { vendorsStanding } from "./vendor-options.format";

export interface VendorsHeadingProps {
  readonly wedding: WeddingProjectStaffView;
  readonly options: readonly VendorOptionItem[];
  /** Left out for someone who offers none. */
  readonly onAdd: (() => void) | undefined;
  readonly onSend: () => void;
}

/** Where the wedding's vendors stand, and what to do with them: add some, remind the family, and send those not sent. */
export function VendorsHeading({ wedding, options, onAdd, onSend }: VendorsHeadingProps) {
  const { rightsOn, canRemind } = useVendorOptionPermissions(wedding);
  const canSend = options.some((option) => rightsOn(option).canSend);
  const isAny = options.length > 0;
  return (
    <>
      <Row gap={4} justify="between" align="end" wrap>
        <Stack className="min-w-48 flex-1">
          <Text variant="title" accessibilityRole="header" aria-level={2}>
            Vendors
          </Text>
          {isAny ? <Text tone="muted">{vendorsStanding(options)}</Text> : null}
        </Stack>
        {isAny && (onAdd || canSend || canRemind) ? (
          <View className="w-full flex-row flex-wrap gap-2.5 md:w-auto">
            {onAdd ? (
              <Button variant="secondary" icon="plus" onPress={onAdd} testID="wedding-vendors-add">
                Add vendors
              </Button>
            ) : null}
            {canRemind ? <RemindAboutVendors projectId={wedding.id} options={options} /> : null}
            {canSend ? (
              <Button icon="send" onPress={onSend} testID="wedding-vendors-send">
                Send to the family
              </Button>
            ) : null}
          </View>
        ) : null}
      </Row>
      {wedding.status === "on_hold" && onAdd ? (
        <Callout kind="info" title="The wedding is on hold">
          Nothing goes to the family, and they answer nothing, until it goes on.
        </Callout>
      ) : null}
    </>
  );
}
