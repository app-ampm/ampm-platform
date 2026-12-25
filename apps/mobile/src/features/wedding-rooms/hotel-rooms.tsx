import type { Money, RoomBlock, WeddingRoomBlocks } from "@ampm/core";
import { Columns, Text } from "@ampm/ui";
import { View } from "react-native";

import { Panel } from "@/components/panel";

import { RoomBlockRow, type RoomBlockRowProps } from "./room-block-row";

type Hotel = WeddingRoomBlocks["hotels"][number];

export interface HotelRoomsProps {
  readonly hotels: readonly Hotel[];
  readonly blocks: readonly RoomBlock[];
  /** What AMPM pays for each, by the rooms' id; null for whoever may not read it. */
  readonly rates: ReadonlyMap<string, Money> | null;
  readonly now: Date;
  /** What the reader may do about rooms; each left out where they may not. */
  readonly actionsOn: (
    block: RoomBlock,
  ) => Pick<RoomBlockRowProps, "onChange" | "onGiveBack" | "onSetOurRate">;
}

interface HotelProps extends Omit<HotelRoomsProps, "hotels"> {
  readonly hotel: Hotel;
}

function HotelPanel({ hotel, blocks, rates, now, actionsOn }: HotelProps) {
  const here = blocks.filter(({ hotelId }) => hotelId === hotel.id);
  return (
    <Panel title={hotel.name} testID={`rooms-at-${hotel.id}`}>
      {here.length === 0 ? <Text tone="muted">No rooms held here.</Text> : null}
      <View>
        {here.map((block, index) => (
          <RoomBlockRow
            key={block.id}
            block={block}
            ourRate={rates ? (rates.get(block.id) ?? null) : undefined}
            now={now}
            isFirst={index === 0}
            {...actionsOn(block)}
          />
        ))}
      </View>
    </Panel>
  );
}

/**
 * The rooms of a wedding, hotel by hotel, two beside each other where there is room.
 *
 *   <HotelRooms hotels={hotels} blocks={blocks} rates={null} now={now} actionsOn={() => ({})} />
 */
export function HotelRooms({ hotels, ...rest }: HotelRoomsProps) {
  const panels = hotels.map((hotel) => <HotelPanel key={hotel.id} hotel={hotel} {...rest} />);
  if (hotels.length === 1) return panels;
  return (
    <Columns ratios={[1, 1]} gap={4.5} align="start">
      {panels}
    </Columns>
  );
}
