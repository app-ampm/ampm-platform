import { Button, Columns, Grid, Icon, ListItem, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { usePageLink } from "@/navigation/use-page-link";

import { FirstTaskPart } from "./first-task";
import { lineOf, type HelpPlace, type Welcome } from "./help.format";
import { useHelpIsUnder } from "./use-help-is-under";

/** A place of their work, and what is there; a press opens its first page. */
function PlaceRow({ place: { key, label, icon, pages } }: { readonly place: HelpPlace }) {
  const link = usePageLink();
  const href = pages[0]?.href ?? "/home";
  return (
    <ListItem
      tone="plain"
      leading={<Icon name={icon} tone="accent" />}
      title={label}
      subtitle={lineOf(href)}
      subtitleLines={4}
      {...link(href)}
      testID={`welcome-${key}`}
    />
  );
}

export interface WelcomeCardProps {
  readonly welcome: Welcome;
  /** They have read it, or gone to do the first thing. */
  readonly onDone: () => void;
}

/**
 * The welcome of a new colleague, over everything on their Home until they put it away (D-476): their role, one thing to
 * start with, the places their work is in, and where to find it all again.
 *
 *   <WelcomeCard welcome={welcome} onDone={putAway} />
 */
export function WelcomeCard({ welcome: { role, places, first }, onDone }: WelcomeCardProps) {
  const link = usePageLink();
  const help = useHelpIsUnder();
  const task = link(first.href);
  const start = (): void => {
    onDone();
    task.onPress();
  };
  return (
    <Panel
      title="Welcome to AMPM"
      trailing={
        <Button variant="secondary" size="sm" onPress={onDone} testID="welcome-done">
          Got it
        </Button>
      }
      testID="welcome"
    >
      <Text className="text-md">{`${role} Here is one thing to start with, and where your work is.`}</Text>
      <Columns ratios={[1, 1.6]} align="start">
        <FirstTaskPart task={first} link={{ ...task, onPress: start }} />
        <Grid columns={{ base: 1, md: 2, lg: 2 }} gap={5}>
          {places.map((place) => (
            <PlaceRow key={place.key} place={place} />
          ))}
        </Grid>
      </Columns>
      <Text variant="bodySmall" tone="muted">
        {`You find this again under Help, in ${help}.`}
      </Text>
    </Panel>
  );
}
