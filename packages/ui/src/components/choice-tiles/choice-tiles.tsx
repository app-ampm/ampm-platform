import { useId } from "react";
import { Pressable, View } from "react-native";

import { useArrowKeys } from "../../hooks/use-arrow-keys";
import { useUnsavedField } from "../../hooks/use-unsaved-field";
import { Icon, type IconName } from "../icon";
import { FieldLabel, FieldMessage, requiredLabel } from "../input/input.parts";
import { Grid, type GridColumns } from "../layout";
import { Text } from "../text";
import { choiceTileStyles } from "./choice-tiles.styles";

export interface ChoiceTile<Value extends string> {
  readonly value: Value;
  readonly label: string;
  /** Two or three words under it: "Can’t wait". */
  readonly hint?: string | undefined;
  readonly icon?: IconName | undefined;
}

export interface ChoiceTilesProps<Value extends string> {
  readonly label: string;
  readonly tiles: readonly ChoiceTile<Value>[];
  /** Null while nothing is chosen. */
  readonly value: Value | null;
  readonly onChange: (value: Value) => void;
  /** How many stand beside each other. */
  readonly columns: GridColumns;
  readonly required?: boolean | undefined;
  /** What the chosen one means, under them. */
  readonly helpText?: string | undefined;
  readonly errorText?: string | undefined;
  /** "<testID>-<value>" on each tile. */
  readonly testID?: string | undefined;
}

interface TileProps<Value extends string> {
  readonly tile: ChoiceTile<Value>;
  readonly isChosen: boolean;
  readonly onPress: () => void;
  readonly testID: string | undefined;
}

function Tile<Value extends string>({ tile, isChosen, onPress, testID }: TileProps<Value>) {
  const { label, hint, icon } = tile;
  const ink = isChosen ? "text-highlight-ink" : "text-primary";
  return (
    <Pressable
      role="radio"
      aria-checked={isChosen}
      accessibilityLabel={[label, hint].filter(Boolean).join(", ")}
      onPress={onPress}
      className={choiceTileStyles({ chosen: isChosen, hasIcon: icon !== undefined })}
      testID={testID}
    >
      {icon ? <Icon name={icon} size="md" tone="inherit" className={ink} /> : null}
      <Text weight="semibold" numberOfLines={1} className={`text-sm ${ink}`}>
        {label}
      </Text>
      {hint ? (
        <Text numberOfLines={1} className={`text-xs ${ink}`}>
          {hint}
        </Text>
      ) : null}
    </Pressable>
  );
}

/**
 * One of a few, all of them in sight and each a press away: what a report is about, how bad it is (Team-Incident). More than
 * eight, or ones with long names, are a `Select`; a view of what is on the page is a `SegmentedControl`.
 *
 *   <ChoiceTiles label="How bad is it?" columns={{ base: 4 }} tiles={SEVERITIES} value={severity} onChange={setSeverity} />
 */
export function ChoiceTiles<Value extends string>(props: ChoiceTilesProps<Value>) {
  const { label, tiles, value, onChange, columns, required = false, testID } = props;
  const { helpText, errorText } = props;
  const id = useId();
  const choose = useUnsavedField(value, onChange);
  const arrowKeys = useArrowKeys("radio");
  return (
    <View className="gap-2" testID={testID}>
      <FieldLabel id={`${id}-label`} label={label} required={required} />
      <View role="radiogroup" accessibilityLabel={requiredLabel(label, required)} {...arrowKeys}>
        <Grid columns={columns} gap={2}>
          {tiles.map((tile) => (
            <Tile
              key={tile.value}
              tile={tile}
              isChosen={tile.value === value}
              onPress={() => choose(tile.value)}
              testID={testID ? `${testID}-${tile.value}` : undefined}
            />
          ))}
        </Grid>
      </View>
      <FieldMessage
        id={`${id}-message`}
        text={errorText ?? helpText}
        isError={errorText !== undefined}
        isHidden={false}
      />
    </View>
  );
}
