import { useState } from "react";
import { Pressable } from "react-native";

import { useHomesWithoutRoom } from "@ampm/api-client";
import type { HomesWithoutRoomPage, HomeWithoutRoom } from "@ampm/core";
import {
  Badge,
  Button,
  cn,
  focusRingStyles,
  LoadMore,
  pressableRowStyles,
  SectionError,
  Skeleton,
  Stack,
  Text,
  useLayoutAt,
} from "@ampm/ui";

import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";
import { SearchField } from "@/components/search-field";
import { householdsWords } from "@/features/guests/guests.format";

import { homeLine, homeWords } from "./rooming.format";
import { useDraggable } from "./use-drag";

/** From so many homes on, finding one by its name is quicker than looking for it. */
const SEARCH_FROM = 8;

interface HomeRowProps {
  readonly home: HomeWithoutRoom;
  /** Both left out for whoever may only read. */
  readonly onPress: (() => void) | undefined;
  readonly onDrag: (() => void) | undefined;
}

function HomeRow({ home, onPress, onDrag }: HomeRowProps) {
  const ref = useDraggable(onDrag);
  const line = homeLine(home);
  return (
    <Pressable
      ref={ref}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={[homeWords(home), line].filter(Boolean).join(". ")}
      accessibilityHint={onPress ? "Opens the rooms they fit in" : undefined}
      className={cn("rounded-xl px-2 py-3", onPress && pressableRowStyles, focusRingStyles)}
      testID={`roomless-${home.household.id}`}
    >
      <Text weight="extrabold" numberOfLines={2}>
        {homeWords(home)}
      </Text>
      {line ? (
        <Text tone="muted" numberOfLines={2} className="text-md">
          {line}
        </Text>
      ) : null}
    </Pressable>
  );
}

type Show = "waiting" | "not_needed";
const PARTS = {
  waiting: { title: "No room yet", none: "Nobody who comes is without a room." },
  not_needed: { title: "Sleeping elsewhere", none: "No home sleeps elsewhere." },
} as const;

interface FootProps {
  readonly show: Show;
  readonly notNeeded: number;
  readonly canPlace: boolean;
  readonly onShow: (show: Show) => void;
}

/** How to go on, and the way to the homes that need no room. */
function Foot({ show, notNeeded, canPlace, onShow }: FootProps) {
  const isDesk = useLayoutAt("lg");
  const elsewhere = `${householdsWords(notNeeded)} ${notNeeded === 1 ? "sleeps" : "sleep"} elsewhere`;
  const hint = isDesk ? "Drag a family on to a room, or tap one and pick." : "Tap one and pick.";
  return (
    <Stack gap={2}>
      {canPlace && show === "waiting" ? (
        <Text tone="muted" className="text-md">
          {hint}
        </Text>
      ) : null}
      {show === "not_needed" || notNeeded > 0 ? (
        <Button
          variant="link"
          size="sm"
          className="self-start"
          onPress={() => onShow(show === "waiting" ? "not_needed" : "waiting")}
          testID="roomless-elsewhere"
        >
          {show === "waiting" ? elsewhere : "Back to those without a room"}
        </Button>
      ) : null}
    </Stack>
  );
}

export interface RoomlessPanelProps {
  readonly projectId: string;
  readonly counts: HomesWithoutRoomPage["counts"] | undefined;
  /** Opens the rooms a home fits in; left out for whoever may only read. */
  readonly onPick?: ((home: HomeWithoutRoom) => void) | undefined;
  /** A home the mouse began to drag, for the room it is let go on. */
  readonly onDrag?: ((home: HomeWithoutRoom) => void) | undefined;
}

type Homes = ReturnType<typeof useHomesWithoutRoom>;

interface HomeRowsProps extends Pick<RoomlessPanelProps, "onPick" | "onDrag"> {
  readonly homes: Homes;
  /** Why there is none, when there is none. */
  readonly none: string;
}

function HomeRows({ homes, none, onPick, onDrag }: HomeRowsProps) {
  if (homes.isPending) return <Skeleton className="h-40 w-full rounded-xl" />;
  if (homes.items.length === 0) return <Text tone="muted">{none}</Text>;
  return (
    <Stack>
      <RowList>
        {homes.items.map((home) => (
          <HomeRow
            key={home.household.id}
            home={home}
            onPress={onPick && (() => onPick(home))}
            onDrag={onDrag && (() => onDrag(home))}
          />
        ))}
      </RowList>
      <LoadMore
        hasMore={homes.hasMore}
        loading={homes.isLoadingMore}
        failed={homes.loadMoreError}
        onLoadMore={homes.loadMore}
        testID="roomless-more"
      />
    </Stack>
  );
}

/**
 * The homes that come and have no room yet, by name (Admin-Rooms, D-383), with what each wishes: tap one to pick its
 * room, or with a mouse drag it on to one.
 *
 *   <RoomlessPanel projectId={projectId} counts={counts} onPick={place} onDrag={hold} />
 */
export function RoomlessPanel({ projectId, counts, onPick, onDrag }: RoomlessPanelProps) {
  const [show, setShow] = useState<Show>("waiting");
  const [search, setSearch] = useState("");
  const asked = { show, ...(search ? { search } : {}) };
  const homes = useHomesWithoutRoom(projectId, asked, { keepPreviousData: true });
  const { title, none } = PARTS[show];
  if (homes.isError) {
    return <SectionError title={title} error={homes.error} onRetry={homes.refetch} />;
  }
  const isLong = search !== "" || homes.items.length >= SEARCH_FROM;
  return (
    <Panel
      title={title}
      trailing={
        <Badge size="md" count={show === "waiting" ? counts?.guests : undefined} max={999} />
      }
      testID="roomless"
    >
      {isLong ? <SearchField label="Find a family" onSearch={setSearch} /> : null}
      <HomeRows {...{ homes, onPick, onDrag }} none={search ? "No family by that name." : none} />
      <Foot
        show={show}
        notNeeded={counts?.notNeeded ?? 0}
        canPlace={onPick !== undefined}
        onShow={setShow}
      />
    </Panel>
  );
}
