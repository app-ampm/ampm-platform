import { ArchImage, useLayoutAt } from "@ampm/ui";

/**
 * The garden in its arch, beside the words of a card that has the page to itself.
 *
 *   <HomeGarden edge="gold" />
 */
export function HomeGarden({ edge }: { readonly edge: "gold" | "pearl" }) {
  const isWide = useLayoutAt("md");
  const size = isWide ? { width: 128, height: 140 } : { width: 76, height: 88 };
  return <ArchImage scene="garden" {...size} edge={edge} />;
}
