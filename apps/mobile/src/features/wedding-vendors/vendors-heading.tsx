import type { VendorOptionItem, WeddingProjectStaffView } from "@ampm/core";
import { Button, Callout, Text } from "@ampm/ui";

import { WeddingHead } from "@/features/weddings/wedding-head";

import { RemindAboutVendors } from "./remind-about-vendors";
import { useVendorOptionPermissions } from "./use-vendor-option-permissions";
import { vendorsStanding } from "./vendor-options.format";

export interface VendorsHeadingProps {
  readonly wedding: WeddingProjectStaffView;
  readonly options: readonly VendorOptionItem[];
  /** Whether sending them leads the page: not while the ivory card of a chosen one asks for something else. */
  readonly isSendMain: boolean;
  /** Left out for someone who offers none. */
  readonly onAdd: (() => void) | undefined;
  readonly onSend: () => void;
}

/** What to do with the wedding's vendors: add some, remind the family, and send those not sent. */
function VendorsActions({ wedding, options, isSendMain, onAdd, onSend }: VendorsHeadingProps) {
  const { rightsOn, canRemind } = useVendorOptionPermissions(wedding);
  const canSend = options.some((option) => rightsOn(option).canSend);
  return (
    <>
      {onAdd ? (
        <Button variant="secondary" icon="plus" onPress={onAdd} testID="wedding-vendors-add">
          Add vendors
        </Button>
      ) : null}
      {canRemind ? <RemindAboutVendors projectId={wedding.id} options={options} /> : null}
      {canSend ? (
        <Button
          variant={isSendMain ? "primary" : "secondary"}
          icon="send"
          onPress={onSend}
          testID="wedding-vendors-send"
        >
          Send to the family
        </Button>
      ) : null}
    </>
  );
}

/** The top of the wedding's vendors: what can be done with them, and where they stand all together. */
export function VendorsHeading(props: VendorsHeadingProps) {
  const { wedding, options, onAdd } = props;
  const isAny = options.length > 0;
  return (
    <>
      <WeddingHead
        wedding={wedding}
        section="vendors"
        actions={isAny ? <VendorsActions {...props} /> : undefined}
      />
      {isAny ? <Text>{vendorsStanding(options)}</Text> : null}
      {wedding.status === "on_hold" && onAdd ? (
        <Callout kind="info" title="The wedding is on hold">
          Nothing goes to the family, and they answer nothing, until it goes on.
        </Callout>
      ) : null}
    </>
  );
}
