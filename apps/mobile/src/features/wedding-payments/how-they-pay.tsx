import { Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

/**
 * How the family's money reaches AMPM, and where a GST invoice comes from.
 *
 *   <HowTheyPay reference={payments.reference} />
 */
export function HowTheyPay({ reference }: { readonly reference: string }) {
  return (
    <Panel title="How they pay" testID="how-they-pay">
      <FactRows
        isNarrow
        items={[
          { key: "how", label: "By", value: "Bank transfer" },
          { key: "reference", label: "Reference", value: reference, isCopied: true },
        ]}
      />
      <Text tone="muted" className="text-sm">
        GST invoices come from your accounts software, not from here.
      </Text>
    </Panel>
  );
}
