import { View } from "react-native";

import { Card, Grid, Icon, Stack, StatusChip, Text, cn } from "@ampm/ui";

import { ListPart } from "@/components/list-part";

import type { Known } from "./knowledge";
import { standingOf, SYSTEM_WORDS, SYSTEMS, type System } from "./systems";

export interface SystemTilesProps {
  readonly known: Known;
  readonly now: Date;
  /** The one whose panel is open; none on a phone, where a panel has the page to itself. */
  readonly open: System | null;
  readonly onOpen: (system: System) => void;
}

interface TileProps extends Pick<SystemTilesProps, "known" | "now" | "onOpen"> {
  readonly system: System;
  readonly isOpen: boolean;
}

function Tile({ system, isOpen, known, now, onOpen }: TileProps) {
  const { name, icon } = SYSTEM_WORDS[system];
  const standing = standingOf(system, known, now);
  return (
    <Card
      tone={isOpen ? "paper" : "night"}
      selected={isOpen}
      padding="none"
      // The open one has a line round it: the others keep its room, so that nothing moves when another is opened.
      className={cn(
        "min-h-32 flex-1 justify-between gap-3 rounded-xl p-4 md:rounded-xl",
        !isOpen && "border-2 border-transparent",
      )}
      onPress={() => onOpen(system)}
      accessibilityLabel={`${name}: ${standing.label.toLowerCase()}`}
      accessibilityState={{ selected: isOpen }}
      aria-current={isOpen ? "true" : undefined}
      testID={`developer-open-${system}`}
    >
      <Stack gap={2} align="start">
        <Icon name={icon} size="md" />
        <Text weight="extrabold" className="text-lg">
          {name}
        </Text>
      </Stack>
      <View className="flex-row">
        <StatusChip {...standing} size="sm" />
      </View>
    </Card>
  );
}

/** The four things this tab watches, each with how it stands; pressing one opens it. */
export function SystemTiles({ known, now, open, onOpen }: SystemTilesProps) {
  return (
    <ListPart title="Open one to see all of it" testID="developer-systems">
      <Grid columns={{ base: 2, md: 4, lg: 4 }} gap={3} narrowest={150}>
        {SYSTEMS.map((system) => (
          <Tile
            key={system}
            system={system}
            isOpen={system === open}
            known={known}
            now={now}
            onOpen={onOpen}
          />
        ))}
      </Grid>
    </ListPart>
  );
}
