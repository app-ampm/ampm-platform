import type { VendorOptionItem, WeddingProjectStaffView } from "@ampm/core";
import { Button } from "@ampm/ui";

import { vendorHref } from "@/features/vendors/vendors.format";
import { WeddingHead } from "@/features/weddings/wedding-head";
import { usePageLink } from "@/navigation/use-page-link";

import type { VendorOptionRights } from "./use-vendor-option-permissions";
import { optionLine } from "./vendor-kinds.format";

/** What one of the page's buttons opens. */
export type OptionAsking = "send" | "answer" | "edit" | "take-off";

export interface OptionHeadingProps {
  readonly wedding: WeddingProjectStaffView;
  readonly option: VendorOptionItem;
  readonly rights: VendorOptionRights;
  readonly onAsk: (asking: OptionAsking) => void;
}

/** Whether it only waits for AMPM's words about it before the family can have it. */
export const needsWords = ({
  option,
  rights,
}: Pick<OptionHeadingProps, "option" | "rights">): boolean =>
  rights.canSend && option.scopeText === null;

/** The vendor's own page, with the pictures of its work. */
function OpenVendor({ option }: Pick<OptionHeadingProps, "option">) {
  const link = usePageLink();
  return (
    <Button variant="secondary" {...link(vendorHref(option.vendor.id))} testID="option-vendor">
      Open their page
    </Button>
  );
}

/** What there is to press: the sending leads while the family has yet to hear of it. */
function Actions(props: OptionHeadingProps) {
  const { option, rights, onAsk } = props;
  const isWordless = needsWords(props);
  return (
    <>
      <OpenVendor option={option} />
      {rights.decisions.length > 0 ? (
        <Button variant="secondary" onPress={() => onAsk("answer")} testID="option-answer">
          Write down their answer
        </Button>
      ) : null}
      {isWordless && rights.canEdit ? (
        <Button icon="edit" onPress={() => onAsk("edit")} testID="option-edit">
          Write what they would do
        </Button>
      ) : null}
      {rights.canSend && !isWordless ? (
        <Button icon="send" onPress={() => onAsk("send")} testID="option-send">
          Send to the family
        </Button>
      ) : null}
    </>
  );
}

/** The top of one vendor of a wedding (AOfferEdit): who it is and for what, and what this person may do about it. */
export function OptionHeading(props: OptionHeadingProps) {
  const { wedding, option } = props;
  return (
    <WeddingHead
      wedding={wedding}
      section="vendors"
      record={option.vendor.name}
      line={optionLine(option, new Date())}
      actions={<Actions {...props} />}
    />
  );
}
