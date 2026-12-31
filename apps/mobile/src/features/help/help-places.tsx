import { Card, Grid, ListItem, Stack, Text, useLayoutAt } from "@ampm/ui";

import { ListPart } from "@/components/list-part";
import { RowList } from "@/components/row-list";
import { usePageLink } from "@/navigation/use-page-link";

import { lineOf, type HelpPlace } from "./help.format";

type HelpPage = HelpPlace["pages"][number];

function PageCard({ page: { label, href } }: { readonly page: HelpPage }) {
  const link = usePageLink();
  return (
    <Card
      padding="none"
      className="flex-1 gap-0.5 rounded-xl p-4"
      {...link(href)}
      accessibilityLabel={[label, lineOf(href)].filter(Boolean).join(": ")}
    >
      <Text weight="extrabold" className="text-lg">
        {label}
      </Text>
      <Text tone="muted" className="text-md">
        {lineOf(href)}
      </Text>
    </Card>
  );
}

function PageRow({
  page: { label, href },
  isFirst,
}: {
  readonly page: HelpPage;
  isFirst: boolean;
}) {
  const link = usePageLink();
  return (
    <ListItem
      tone="plain"
      title={label}
      subtitle={lineOf(href)}
      showChevron
      {...link(href)}
      className={isFirst ? "border-t-0" : undefined}
    />
  );
}

/**
 * The person's pages with what each is for, under the places of their menu: rows on a phone, small cards from 768.
 *
 *   <HelpPlaces places={helpPlacesFor(me)} />
 */
export function HelpPlaces({ places }: { readonly places: readonly HelpPlace[] }) {
  const isWide = useLayoutAt("md");
  return (
    <Stack gap={5}>
      {places.map(({ key, label, pages }) => (
        <ListPart key={key} title={label} testID={`help-${key}`}>
          {isWide ? (
            <Grid columns={{ md: 2, lg: 3 }} gap={3}>
              {pages.map((page) => (
                <PageCard key={page.href} page={page} />
              ))}
            </Grid>
          ) : (
            <Card padding="none" className="px-4 py-1">
              <RowList>
                {pages.map((page, index) => (
                  <PageRow key={page.href} page={page} isFirst={index === 0} />
                ))}
              </RowList>
            </Card>
          )}
        </ListPart>
      ))}
    </Stack>
  );
}
