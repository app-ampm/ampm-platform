import { useState, type ReactNode } from "react";
import { View } from "react-native";

import { Card, type CardTone } from "../components/card";
import { Row } from "../components/layout";
import { Screen } from "../components/screen";
import { ScreenHeader } from "../components/screen-header";
import { SegmentedControl } from "../components/segmented-control";
import { StatusChip } from "../components/status-chip";
import { Text } from "../components/text";
import { useBreakpoint } from "../hooks/use-breakpoint";
import { useIsClient } from "../hooks/use-is-client";
import { PageGround } from "../theme/ground";
import type { Ground } from "../theme/ground.types";
import { allStories, type Story, type StoryModule } from "../stories";

function chunk<T>(items: readonly T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += size) rows.push(items.slice(i, i + size));
  return rows;
}

/** The card every story is drawn on, and the page that stands on: a part has to read on all, with the same classes. */
const SURFACES = [
  { value: "night", label: "On night", tone: "night", ground: "night" },
  { value: "paper", label: "On paper", tone: "paper", ground: "night" },
  { value: "day", label: "On day", tone: "night", ground: "day" },
] as const satisfies readonly {
  readonly value: string;
  readonly label: string;
  readonly tone: CardTone;
  readonly ground: Ground;
}[];

type GallerySurface = (typeof SURFACES)[number];

/** One variant or state in its section. */
function StoryCell({ story }: { readonly story: Story }) {
  return (
    <View className="flex-1 gap-3 border-t border-subtle pt-3">
      <Text variant="label">{story.name}</Text>
      {story.description ? (
        <Text variant="bodySmall" tone="muted">
          {story.description}
        </Text>
      ) : null}
      {story.render()}
    </View>
  );
}

interface SectionProps {
  readonly module: StoryModule;
  readonly columns: number;
  readonly surface: GallerySurface;
}

/** A component's stories in one card, night, paper or day, one to three cells a row. */
function Section({ module, columns, surface }: SectionProps) {
  return (
    <Card
      tone={surface.tone}
      padding="lg"
      className="gap-4"
      testID={`gallery-section-${module.title}`}
    >
      <Text variant="heading">{module.title}</Text>
      {chunk(module.stories, columns).map((row, index) => (
        <Row key={index} gap={4.5} align="start">
          {row.map((story) => (
            <StoryCell key={story.name} story={story} />
          ))}
          {row.length < columns
            ? Array.from({ length: columns - row.length }, (_, i) => (
                <View key={`pad-${i}`} className="flex-1" />
              ))
            : null}
        </Row>
      ))}
    </Card>
  );
}

export interface GalleryProps {
  /**
   * A sticky bar under the catalogue (Screen's footer), for the app's own shortcuts; Screen
   * keeps it clear of the home indicator and keeps room for it at the end of the scroll.
   */
  readonly footer?: ReactNode;
}

/**
 * Every component in every variant and state, on phone, tablet and web (standards §2.7 step 4), on
 * the Festival Night canvas: a section per component, a cell per story, and a switch that draws them all
 * on night, on paper or on the light ground of the team's pages. One column on a phone, two on a tablet,
 * three on a desktop window; the chip
 * shows the breakpoint.
 *
 *   <Gallery footer={<Row gap={2} justify="end"><Link href="/account" variant="nav">Account</Link></Row>} />
 */
export function Gallery({ footer }: GalleryProps = {}) {
  const { breakpoint, width, isPhone, isTablet } = useBreakpoint();
  // The server knows no window: it renders the phone layout and the client takes over after hydration.
  const isClient = useIsClient();
  const [surface, setSurface] = useState<GallerySurface>(SURFACES[0]);
  const columns = !isClient || isPhone ? 1 : isTablet ? 2 : 3;
  const sizeLabel = isClient ? `${breakpoint}, ${Math.round(width)} px` : "…";
  return (
    <PageGround ground={surface.ground}>
      <Screen
        testID="gallery"
        contentClassName="gap-4.5"
        footer={footer}
        header={
          <ScreenHeader
            eyebrow="Festival Night"
            title="AMPM UI"
            subtitle="Every component of the kit, in each variant and state."
            trailing={<StatusChip label={sizeLabel} tone="info" size="sm" />}
            actions={
              <SegmentedControl
                accessibilityLabel="Draw every part on"
                options={SURFACES}
                value={surface.value}
                onChange={(next) =>
                  setSurface(SURFACES.find((each) => each.value === next) ?? SURFACES[0])
                }
              />
            }
          />
        }
      >
        {allStories.map((module) => (
          <Section key={module.title} module={module} columns={columns} surface={surface} />
        ))}
      </Screen>
    </PageGround>
  );
}
