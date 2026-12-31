import type { ClientWeddingView } from "@ampm/core";
import { Button, Card, Photo, Row, Stack, Text } from "@ampm/ui";

import { PhotoLinkCard } from "@/components/photo-link-card";
import { ownWeddingHref } from "@/features/own-weddings/own-wedding.format";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

/** Mehendi, haldi, sangeet and the wedding, as their own pages show them. */
const FUNCTIONS = ["arches", "tree2", "mandap", "pavilion"] as const;

/**
 * The way from a demo's home into the sample wedding (D-316): whose it is, and what there is to see.
 *
 *   <SampleWeddingCard wedding={sample} />
 */
export function SampleWeddingCard({ wedding }: { readonly wedding: ClientWeddingView }) {
  const link = usePageLink();
  const { isWide } = useWindowClass();
  const href = ownWeddingHref(wedding.id);
  const whose = [wedding.name, wedding.destination?.name].filter(Boolean).join(", ");
  if (!isWide) {
    return (
      <PhotoLinkCard
        photo="pavilion"
        title={whose}
        detail="A sample wedding to look around"
        href={href}
        testID="demo-sample-wedding"
      />
    );
  }
  return (
    <Card tone="peacock" className="grow flex-row items-center gap-5 p-6">
      <Row gap={2} aria-hidden>
        {FUNCTIONS.map((photo) => (
          <Photo key={photo} name={photo} className="h-14 w-12 rounded" />
        ))}
      </Row>
      <Stack gap={1} className="min-w-0 flex-1">
        <Text variant="heading" accessibilityRole="header">
          Look around a sample wedding
        </Text>
        <Text>{`${whose}. Every function, how the day goes, and who at AMPM runs it.`}</Text>
      </Stack>
      <Button variant="paper" {...link(href)} className="self-center" testID="demo-sample-wedding">
        Open it
      </Button>
    </Card>
  );
}
