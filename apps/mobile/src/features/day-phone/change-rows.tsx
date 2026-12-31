import { View } from "react-native";

import type { KeptChange } from "@ampm/api-client";
import { Icon, Text } from "@ampm/ui";

import { PhoneRow } from "@/components/phone-row";
import { RowList } from "@/components/row-list";

import { changeLine } from "./change-words";

const Where = ({ at }: { readonly at: string }) => (
  <View className="shrink-0 items-end gap-0.5">
    <Text className="text-sm">On this phone</Text>
    <Text tone="muted" className="text-sm tabular-nums">
      {at}
    </Text>
  </View>
);

export interface WaitingRowsProps {
  readonly waiting: readonly KeptChange[];
  readonly now: Date;
}

/**
 * What was done on this phone and still has to go out, the oldest first (AmOffline): of what, what was done, and when.
 *
 *   <WaitingRows waiting={standing.waiting} now={new Date()} />
 */
export function WaitingRows({ waiting, now }: WaitingRowsProps) {
  return (
    <View testID="waiting-changes">
      <RowList>
        {waiting.map((each) => {
          const { key, label, title, detail } = changeLine(each, now);
          return (
            <PhoneRow
              key={key}
              title={title}
              detail={detail}
              trailing={<Where at={label} />}
              label={[label, title, detail].filter(Boolean).join(", ")}
              testID={`waiting-${key}`}
            />
          );
        })}
      </RowList>
    </View>
  );
}

export interface NotTakenRowsProps {
  readonly notTaken: readonly (KeptChange & { readonly message: string })[];
  readonly now: Date;
}

/**
 * What AMPM didn't take, each with its reason: gold, since somebody has to read it.
 *
 *   <NotTakenRows notTaken={standing.notTaken} now={new Date()} />
 */
export function NotTakenRows({ notTaken, now }: NotTakenRowsProps) {
  return (
    <RowList>
      {notTaken.map((each) => {
        const { key, label, title, detail } = changeLine(each, now, each.message);
        return (
          <PhoneRow
            key={key}
            leading={<Icon name="alert-circle" size="sm" tone="accent" />}
            title={title}
            detail={detail}
            trailing={
              <Text tone="muted" className="shrink-0 text-sm tabular-nums">
                {label}
              </Text>
            }
            label={[label, title, detail].filter(Boolean).join(", ")}
            testID={`not-taken-${key}`}
          />
        );
      })}
    </RowList>
  );
}
