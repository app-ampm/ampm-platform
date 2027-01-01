import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { cn, focusRingStyles, pagePress, pressableRowStyles, Text, type PageLink } from "@ampm/ui";

export interface PhoneFact {
  readonly key: string;
  readonly label: string;
  readonly value: ReactNode;
  /** Over the row's whole width, for a sentence; half of it otherwise. */
  readonly isWide?: boolean | undefined;
}

export interface ClientPhoneRowProps {
  readonly title: string;
  /** Under the name: the couple. */
  readonly detail?: string | null | undefined;
  readonly facts: readonly PhoneFact[];
  readonly link: PageLink;
  /** What a screen reader hears for the row. */
  readonly label: string;
  readonly testID: string;
}

/**
 * One client in a list on a phone (AmClients): the name, then what the table has beside it, two to a line, each under
 * its own small label. It opens the client's page and stands in a `RowList`.
 *
 *   <ClientPhoneRow title={account.name} facts={[{ key: "where", label: "Where", value: "Udaipur" }]}
 *     link={linkTo(account.id)} label="Menon family, active" testID="account-row" />
 */
export function ClientPhoneRow({ title, detail, facts, link, label, testID }: ClientPhoneRowProps) {
  return (
    <Pressable
      {...pagePress(link)}
      accessibilityLabel={label}
      className={cn("border-t border-subtle py-3.5", pressableRowStyles, focusRingStyles)}
      testID={testID}
    >
      <Text weight="semibold">{title}</Text>
      {detail ? <Text className="text-sm">{detail}</Text> : null}
      <View className="flex-row flex-wrap gap-y-2 pt-1.5">
        {facts.map(({ key, label: name, value, isWide }) => (
          <View key={key} className={isWide ? "w-full" : "w-1/2 pr-4"}>
            <Text tone="muted" className="text-xs">
              {name}
            </Text>
            {typeof value === "string" ? <Text className="text-sm">{value}</Text> : value}
          </View>
        ))}
      </View>
    </Pressable>
  );
}
