import { View } from "react-native";

import { useSendVendorOptions } from "@ampm/api-client";
import {
  VENDOR_OPTIONS_AT_ONCE,
  type VendorOptionItem,
  type WeddingProjectStaffView,
} from "@ampm/core";
import { Button, Callout, Checkbox, Row, Sheet, Stack, Text } from "@ampm/ui";

import { useVendorPricePermissions } from "@/features/vendor-prices/use-vendor-price-permissions";
import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { useTicked, type Ticked } from "@/features/weddings/use-ticked";

import { useVendorOptionPermissions } from "./use-vendor-option-permissions";
import { daysMark, familySees, vendorsCount, whatFor } from "./vendor-options.format";

export interface SendOptionsSheetProps {
  readonly wedding: WeddingProjectStaffView;
  /** Those to choose from; what can't be sent is left out. One alone is not ticked: it is the one meant. */
  readonly options: readonly VendorOptionItem[];
  /** Somebody of the family can say yes or no. */
  readonly hasApprover: boolean;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

/** Those the family can be sent now, those that still need their words, and the send. */
function useSendOptions({ wedding, options, isOpen, onClose }: SendOptionsSheetProps) {
  const { rightsOn } = useVendorOptionPermissions(wedding);
  const notSent = options.filter((option) => rightsOn(option).canSend);
  const ready = notSent.filter(({ scopeText }) => scopeText !== null);
  const choice = useTicked(ready, isOpen, VENDOR_OPTIONS_AT_ONCE);
  const send = useSendVendorOptions(wedding.id);
  const change = useSheetChange(onClose);
  const submit = (): void => {
    const [first, ...others] = choice.chosen;
    if (send.isPending || !first) return;
    const who = others.length === 0 ? first.vendor.name : vendorsCount(choice.chosen.length);
    change(send, { optionIds: choice.chosen.map(({ id }) => id) }, () => ({
      title: `The family can see ${who} now`,
      tone: "success",
    }));
  };
  const unready = notSent.filter(({ scopeText }) => scopeText === null);
  return { choice, ready, unready, submit, isPending: send.isPending };
}

interface ChoicesProps {
  readonly options: readonly VendorOptionItem[];
  readonly choice: Ticked<VendorOptionItem>;
}

function Choices({ options, choice: { ticked, tick, isAll, tickAll } }: ChoicesProps) {
  const now = new Date();
  return (
    <View className="gap-1">
      <Row>
        <Button variant="link" size="sm" onPress={tickAll} testID="send-vendors-all">
          {isAll ? "Untick them all" : "Tick them all"}
        </Button>
      </Row>
      {options.map((option) => (
        <Checkbox
          key={option.id}
          checked={ticked.has(option.id)}
          onCheckedChange={(isOn) => tick(option.id, isOn)}
          label={option.vendor.name}
          // One vendor may be offered for two functions: the name alone would be heard twice.
          accessibilityLabel={`${option.vendor.name}, ${option.category.name}, ${whatFor(option, now)}`}
          description={[option.category.name, whatFor(option, now), daysMark(option)?.label]
            .filter(Boolean)
            .join(". ")}
          testID={`send-vendor-${option.id}`}
        />
      ))}
    </View>
  );
}

/** Who can't be sent yet, and why. */
function Unready({ options }: Pick<ChoicesProps, "options">) {
  if (options.length === 0) return null;
  const names = options.map(({ vendor }) => vendor.name).join(", ");
  return (
    <Callout kind="info" title="Write what they would do first" testID="send-vendors-unready">
      {names}
    </Callout>
  );
}

const NobodyAnswers = () => (
  <Callout
    kind="warning"
    title="Nobody from the family can say yes yet"
    testID="send-vendors-nobody"
  >
    Add them under People on this wedding, then send these.
  </Callout>
);

/**
 * Show vendors to the family (TW-38, AC-08.1): as many as are ticked, together, or the one whose page it is opened
 * from. One that is taken on those days goes all the same (AC-08.3); one without words for the family does not.
 *
 *   <SendOptionsSheet wedding={wedding} options={items} hasApprover isOpen={isSending} onClose={close} />
 */
export function SendOptionsSheet(props: SendOptionsSheetProps) {
  const { choice, ready, unready, submit, isPending } = useSendOptions(props);
  const { readsQuotes } = useVendorPricePermissions(props.wedding);
  const { chosen, isAlone } = choice;
  const count = chosen.length;
  const label = isAlone ? `Send ${ready[0]?.vendor.name ?? "it"}` : `Send ${vendorsCount(count)}`;
  return (
    <Sheet
      open={props.isOpen}
      onClose={props.onClose}
      title="Send to the family"
      footer={
        <Button
          fullWidth
          icon="send"
          disabled={count === 0 || !props.hasApprover}
          loading={isPending}
          onPress={submit}
          testID="send-vendors-submit"
        >
          {count === 0 ? "Tick a vendor first" : label}
        </Button>
      }
      testID="send-vendors"
    >
      <Stack gap={4}>
        <Text>{`They can choose or turn down each one from then on. They see ${familySees(readsQuotes)}`}</Text>
        {props.hasApprover ? null : <NobodyAnswers />}
        {ready.length > 1 ? <Choices options={ready} choice={choice} /> : null}
        <Unready options={unready} />
      </Stack>
    </Sheet>
  );
}
