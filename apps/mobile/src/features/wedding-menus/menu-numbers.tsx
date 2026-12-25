import type { MenuCourses, MenuDetail } from "@ampm/core";
import { Button, Callout, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { FunctionGiven } from "@/features/given-numbers/function-given";
import { headcountHref, plateRows, restWords } from "@/features/guests/headcount.format";
import { usePageLink } from "@/navigation/use-page-link";

import { leftOut } from "./menus.format";

type Numbers = NonNullable<MenuDetail["numbers"]>;

/** Those who come, then what they eat, the children and the infants in the same rows as the headcount's. */
function numberRows(numbers: Numbers): readonly FactRow[] {
  const { invited, coming, maybe, noReply } = numbers;
  const rest = restWords({ maybe, noReply, notComing: invited - coming - maybe - noReply });
  const plates = plateRows(numbers).map(({ key, label, guests }) => ({
    key,
    label,
    value: String(guests),
  }));
  return [
    { key: "coming", label: "Coming", value: String(coming), detail: rest ?? undefined },
    ...plates,
  ];
}

function HeadcountLink({ projectId }: Pick<MenuNumbersProps, "projectId">) {
  const link = usePageLink();
  return (
    <Button
      variant="secondary"
      size="sm"
      {...link(headcountHref(projectId))}
      accessibilityLabel="The headcount of the whole wedding"
      testID="menu-headcount"
    >
      Headcount
    </Button>
  );
}

export interface MenuNumbersProps {
  readonly projectId: string;
  readonly menu: Pick<MenuDetail, "function">;
  readonly numbers: Numbers;
  /** The dishes of the version that is looked at, which have to feed those who come. */
  readonly courses: MenuCourses;
  /** Whether the wedding still takes changes. */
  readonly isOpen: boolean;
}

/**
 * How many come to a menu's function and what they eat, as they answered by now (AC-11.1), and whoever would find
 * nothing marked for them; then what the hotel was told to cook for.
 *
 *   <MenuNumbers {...{ projectId, menu, numbers, isOpen }} courses={version.courses} />
 */
export function MenuNumbers({ projectId, menu, numbers, courses, isOpen }: MenuNumbersProps) {
  const given = <FunctionGiven {...{ projectId, isOpen }} functionId={menu.function.id} />;
  if (numbers.invited === 0) {
    return (
      <Panel title="Who eats" tone="night" testID="menu-numbers">
        <Text tone="muted">{`Nobody is asked to ${menu.function.name} yet, so there are no numbers.`}</Text>
        {given}
      </Panel>
    );
  }
  const missing = leftOut(numbers, courses);
  return (
    <Panel
      title="Who eats"
      trailing={<HeadcountLink projectId={projectId} />}
      testID="menu-numbers"
    >
      <FactRows items={numberRows(numbers)} />
      {missing.length > 0 ? (
        <Callout kind="warning" title="Not on the menu yet" testID="menu-left-out">
          {missing.join(" ")}
        </Callout>
      ) : null}
      {given}
    </Panel>
  );
}
