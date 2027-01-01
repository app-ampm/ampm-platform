import type { ReactNode } from "react";
import { View } from "react-native";

import { formatDay, type PaymentEntry } from "@ampm/core";
import { Button, Row, Stack, Text } from "@ampm/ui";

import { paymentDetail } from "./payments.format";

/** One thing that can be done about a payment: give some back, take it off. */
export interface MoneyAction {
  readonly key: string;
  readonly label: string;
  readonly onPress: () => void;
}

export interface MoneyRowProps {
  readonly entry: PaymentEntry;
  /** The amount as this reader may see it: a client's figure, or one of AMPM's own. */
  readonly amount: string;
  /** What it was where that is not plain: "Given back". */
  readonly kind?: string | undefined;
  readonly actions: readonly MoneyAction[];
  /** What belongs under it: what was given back of it. */
  readonly children?: ReactNode;
}

/** What holds them: the last one is ruled below too. */
export function MoneyRows({ children }: { readonly children: ReactNode }) {
  return (
    <View role="list" className="border-b border-subtle">
      {children}
    </View>
  );
}

/**
 * Money that moved, one payment to a row: how much and on which day, how it came, and what can be done about it.
 *
 *   <MoneyRow entry={payment} amount="₹5,00,000" actions={actions} />
 */
export function MoneyRow({ entry, amount, kind, actions, children }: MoneyRowProps) {
  const { id, paidOn } = entry;
  const words = `${amount} on ${formatDay(paidOn)}`;
  return (
    <View role="listitem" className="border-t border-subtle py-3.5" testID={`money-${id}`}>
      <Row gap={2} align="start" justify="between" wrap>
        <Stack className="min-w-48 flex-1">
          <Text weight="semibold" tone="primary" className="text-md tabular-nums">
            {kind ? `${kind} ${words}` : words}
          </Text>
          <Text tone="muted" className="text-sm">
            {paymentDetail(entry)}
          </Text>
        </Stack>
        <Row gap={5}>
          {actions.map(({ key, label, onPress }) => (
            <Button
              key={key}
              variant="link"
              size="sm"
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
