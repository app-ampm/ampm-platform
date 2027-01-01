import { ListItem, Section } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { usePageLink } from "@/navigation/use-page-link";

import { lineOf, type HelpPlace } from "./help.format";

/**
 * The person's pages with what each is for, under the places of their menu (after ARules).
 *
 *   <HelpPlaces places={helpPlacesFor(me)} />
 */
export function HelpPlaces({ places }: { readonly places: readonly HelpPlace[] }) {
  const link = usePageLink();
  return places.map(({ key, label, pages }) => (
    <Section key={key} title={label} testID={`help-${key}`}>
      <RowList>
        {pages.map((page) => (
          <ListItem
            key={page.href}
            tone="plain"
            title={page.label}
            subtitle={lineOf(page.href)}
            showChevron
            {...link(page.href)}
          />
        ))}
      </RowList>
    </Section>
  ));
}
