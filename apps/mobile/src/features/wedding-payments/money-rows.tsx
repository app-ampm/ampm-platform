import type { ReactNode } from "react";
import { View } from "react-native";

import { formatDay, type PaymentEntry } from "@ampm/core";
import { Button, cn, Row, Stack, Text } from "@ampm/ui";

import { paymentDetail } from "./payments.format";

/** One thing that can be done about a payment: give some back, take it off. */
export interface MoneyAction {
  readonly key: string;
  readonly label: string;
  readonly icon: "undo" | "trash";
  readonly onPress: () => void;
}

export interface MoneyRowProps {
  readonly entry: PaymentEntry;
  /** The amount as this reader may see it: a client's figure, or one of AMPM's own. */
  readonly amount: string;
  /** What it was where that is not plain: "Given back". */
  readonly kind?: string | undefined;
  readonly isFirst: boolean;
  readonly actions: readonly MoneyAction[];
  /** What belongs under it: what was given back of it. */
  readonly children?: ReactNode;
}

/**
 * Money that moved, one payment to a row: how much and on which day, how it came, and what can be done about it.
 *
 *   <MoneyRow entry={payment} amount="₹5,00,000" isFirst actions={actions} />
 */
export function MoneyRow({ entry, amount, kind, isFirst, actions, children }: MoneyRowProps) {
  const { id, paidOn } = entry;
  const words = `${amount} on ${formatDay(paidOn)}`;
  return (
    <View
      className={cn("py-2.5", isFirst ? "pt-0.5" : "border-t border-subtle")}
      testID={`money-${id}`}
    >
      <Row gap={2} align="start" justify="between" wrap>
        <Stack className="min-w-48 flex-1">
          <Text weight="bold" className="tabular-nums">
            {kind ? `${kind} ${words}` : words}
          </Text>
          <Text tone="muted" className="text-md">
            {paymentDetail(entry)}
          </Text>
        </Stack>
        <Row gap={1}>
          {actions.map(({ key, label, icon, onPress }) => (
            <Button
              key={key}
              variant="ghost"
              size="sm"
              icon={icon}
              onPress={onPress}
              accessibilityLabel={`${label} ${words}`}
              testID={`money-${id}-${key}`}
            >
              {label}
            </Button>
          ))}
        </Row>
      </Row>
      {children}
    </View>
  );
}
