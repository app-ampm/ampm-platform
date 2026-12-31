import type { VendorOptionItem } from "@ampm/core";
import { Button, Card, Row, Stack, Text } from "@ampm/ui";
import { View } from "react-native";

import { VendorCover } from "@/features/vendors/vendor-cover";
import { vendorHref } from "@/features/vendors/vendors.format";
import { usePageLink } from "@/navigation/use-page-link";

import { OptionMarks } from "./option-marks";
import type { VendorOptionRights } from "./use-vendor-option-permissions";
import { optionStanding, whatFor } from "./vendor-options.format";

/** What one of the page's buttons opens. */
export type OptionAsking = "send" | "answer" | "edit" | "take-off";

export interface OptionHeadingProps {
  readonly option: VendorOptionItem;
  readonly rights: VendorOptionRights;
  readonly onAsk: (asking: OptionAsking) => void;
}

/** The vendor's own page, with the pictures of its work. */
function OpenVendor({ option }: Pick<OptionHeadingProps, "option">) {
  const link = usePageLink();
  return (
    <Button
      variant="secondary"
      iconEnd="arrow-right"
      {...link(vendorHref(option.vendor.id))}
      testID="option-vendor"
    >
      Open their page
    </Button>
  );
}

/** What there is to press: the one thing that comes next leads, and taking it off comes last. */
function Buttons({ option, rights, onAsk }: OptionHeadingProps) {
  const needsWords = rights.canSend && option.scopeText === null;
  return (
    <Row gap={2.5} wrap>
      {rights.canSend && !needsWords ? (
        <Button icon="send" onPress={() => onAsk("send")} testID="option-send">
          Send to the family
        </Button>
      ) : null}
      {rights.decisions.length > 0 ? (
        <Button onPress={() => onAsk("answer")} testID="option-answer">
          Write down their answer
        </Button>
      ) : null}
      {rights.canEdit ? (
        <Button
          variant={needsWords ? "primary" : "secondary"}
          icon="edit"
          onPress={() => onAsk("edit")}
          testID="option-edit"
        >
          {needsWords ? "Write what they would do" : "Edit"}
        </Button>
      ) : null}
      <OpenVendor option={option} />
      {rights.canTakeOff ? (
        <Button variant="ghost" onPress={() => onAsk("take-off")} testID="option-take-off">
          Take off
        </Button>
      ) : null}
    </Row>
  );
}

/** Who it is, for what, and where it stands. */
function Who({ option }: Pick<OptionHeadingProps, "option">) {
  const { vendor, category } = option;
  const about = [category.name, whatFor(option, new Date()), vendor.baseCity];
  return (
    <Row gap={4} align="start">
      <VendorCover
        vendor={{ ...vendor, primaryCategory: category }}
        className="h-20 w-24 rounded-xl md:h-24 md:w-32"
        isSmall
      />
      <View className="min-w-0 flex-1 gap-1.5">
        <Text variant="title" accessibilityRole="header">
          {vendor.name}
        </Text>
        <Text tone="muted">{about.filter(Boolean).join(". ")}</Text>
        <Row gap={2} wrap>
          <OptionMarks option={option} />
        </Row>
      </View>
    </Row>
  );
}

/**
 * One vendor of a wedding on a paper card (D-330): who it is and for what, what it would do in the words the family
 * reads, where it stands, and what this person may do about it.
 */
export function OptionHeading(props: OptionHeadingProps) {
  const { option, rights } = props;
  return (
    <Card tone="paper" className="gap-4 rounded-xl p-4.5 md:rounded-3xl md:px-7 md:py-6">
      <Who option={option} />
      <Text>{optionStanding(option, new Date())}</Text>
      {option.scopeText ? (
        <Stack>
          <Text variant="label">What they would do</Text>
          <Text testID="option-scope-text">{option.scopeText}</Text>
        </Stack>
      ) : null}
      <Buttons {...props} />
      {rights.mustEndContract ? (
        <Text tone="muted" testID="option-under-contract">
          They have a signed contract. To take them off the wedding, end it first.
        </Text>
      ) : null}
    </Card>
  );
}
