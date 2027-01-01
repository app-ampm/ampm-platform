import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { cn, focusRingStyles, Icon, pressableRowStyles, Text, useLayoutAt } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import type { StandingLook } from "@/features/wedding-readiness/readiness.format";

/** A column between the name and where it stands. */
export interface ProductionColumn {
  readonly key: string;
  readonly header: string;
  /** How wide it is at a desk: "w-1/5". */
  readonly width: string;
}

export interface ProductionRowProps {
  readonly title: string;
  /** Under the title: who performs, what kind of thing it is. */
  readonly detail: string;
  readonly columns: readonly ProductionColumn[];
  /** What each column holds, by its key; null where nothing is said. */
  readonly values: Readonly<Record<string, string | null>>;
  readonly marks: readonly StandingLook[];
  readonly isOpen: boolean;
  /** Left out for one with nothing more to show. */
  readonly onToggle: (() => void) | undefined;
  /** What shows under it once it is pressed. */
  readonly children: ReactNode;
  readonly testID: string;
}

const MARKS_WIDTH = "w-1/5 pl-3";

/** The columns' names over the rows at a desk; on a phone each value has its own. */
export function ProductionHeads(props: Pick<ProductionRowProps, "title" | "columns">) {
  const isTable = useLayoutAt("md");
  if (!isTable) return null;
  return (
    // Each row says all of it by itself.
    <View className="flex-row pb-2.5" aria-hidden>
      <Text tone="muted" className="flex-1 text-xs">
        {props.title}
      </Text>
      {props.columns.map(({ key, header, width }) => (
        <Text key={key} tone="muted" className={cn("pl-3 text-xs", width)}>
          {header}
        </Text>
      ))}
      <View className={MARKS_WIDTH} />
      <View className="w-6" />
    </View>
  );
}

type WordsProps = Pick<ProductionRowProps, "title" | "detail" | "columns" | "values" | "marks">;

const Name = ({ title, detail }: Pick<WordsProps, "title" | "detail">) => (
  <View className="min-w-0 flex-1">
    <Text weight="semibold" tone="primary" className="text-md">
      {title}
    </Text>
    <Text className="text-sm">{detail}</Text>
  </View>
);

const Marks = ({ marks }: Pick<WordsProps, "marks">) =>
  marks.map(({ label, tone }) => <StatusMark key={label} label={label} tone={tone} />);

function Cells({ title, detail, columns, values, marks }: WordsProps) {
  return (
    <>
      <Name title={title} detail={detail} />
      {columns.map(({ key, width }) => (
        <Text key={key} className={cn("pl-3 text-sm", width)}>
          {values[key] ?? ""}
        </Text>
      ))}
      <View className={cn("gap-1", MARKS_WIDTH)}>
        <Marks marks={marks} />
      </View>
    </>
  );
}

/** On a phone each is a block: its name, what the columns hold two abreast, and where it stands. */
function Block({ title, detail, columns, values, marks }: WordsProps) {
  const said = columns.filter(({ key }) => values[key]);
  return (
    <View className="min-w-0 flex-1 gap-2 py-1">
      <Name title={title} detail={detail} />
      {said.length > 0 ? (
        <View className="flex-row gap-4">
          {said.map(({ key, header }) => (
            <View key={key} className="min-w-0 flex-1">
              <Text tone="muted" className="text-xs">
                {header}
              </Text>
              <Text className="text-sm">{values[key]}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <Marks marks={marks} />
    </View>
  );
}

const ROW = "min-h-14 flex-row items-center py-2.5";

/** The row in one breath: what each column holds, by its name. */
const spoken = ({ title, detail, columns, values, marks }: WordsProps): string =>
  [
    title,
    detail,
    ...columns.map(({ key, header }) => (values[key] ? `${header}: ${values[key]}` : null)),
    ...marks.map(({ label }) => label),
  ]
    .filter(Boolean)
    .join(", ");

/**
 * One line of what is on a function's stage (AProduction): its name and its columns with where it stands, and under it,
 * once it is pressed, the rest of it and what can be done.
 *
 *   <ProductionRow title="DJ set" detail="Bass Theory" columns={ACT_COLUMNS} values={values} marks={[look]} … />
 */
export function ProductionRow({
  isOpen,
  onToggle,
  children,
  testID,
  ...words
}: ProductionRowProps) {
  const isTable = useLayoutAt("md");
  const body = isTable ? <Cells {...words} /> : <Block {...words} />;
  return (
    <View className="border-t border-subtle" testID={testID}>
      {onToggle ? (
        <Pressable
          role="button"
          aria-expanded={isOpen}
          accessibilityLabel={spoken(words)}
          onPress={onToggle}
          className={cn(ROW, pressableRowStyles, focusRingStyles)}
          testID={`${testID}-open`}
        >
          {body}
          <View className="w-6 items-end">
            <Icon name={isOpen ? "chevron-up" : "chevron-down"} size="sm" tone="accent" />
          </View>
        </Pressable>
      ) : (
        <View className={ROW}>
          {body}
          <View className="w-6" />
        </View>
      )}
      {isOpen ? children : null}
    </View>
  );
}
