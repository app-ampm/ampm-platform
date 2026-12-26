import type { ReactNode } from "react";

import { Avatar, Button, ListItem, StatusChip } from "@ampm/ui";

export interface PersonRowProps {
  readonly name: string;
  readonly role: string;
  /** Under the role, for one who has not come in yet: "Invited 22 Dec". */
  readonly waiting?: string | undefined;
  readonly isFirst: boolean;
  /** Opens what can be changed; left out where nothing can. */
  readonly onChange?: (() => void) | undefined;
  /** Said in place of the button, for one there is a reason not to change; under the role when there is a button too. */
  readonly chip?: string | undefined;
  readonly testID: string;
}

function trailingOf({ name, onChange, chip, testID }: PersonRowProps): ReactNode {
  if (chip && !onChange) return <StatusChip label={chip} tone="info" />;
  if (!onChange) return undefined;
  return (
    <Button
      variant="secondary"
      size="sm"
      onPress={onChange}
      accessibilityLabel={`Change ${name}`}
      testID={`${testID}-change`}
    >
      Change
    </Button>
  );
}

/**
 * One person on a wedding (Admin-Members): who they are, what they do and the way to change it.
 *
 *   <PersonRow name="Zoya Khan" role="Production" isFirst={false} onChange={open} testID="team-…" />
 */
export function PersonRow(props: PersonRowProps) {
  const { name, role, waiting, isFirst, onChange, chip, testID } = props;
  const said = onChange && chip ? <StatusChip label={chip} tone="info" /> : undefined;
  return (
    <ListItem
      tone="plain"
      leading={<Avatar name={name} tone="highlight" />}
      title={name}
      subtitle={role}
      footer={waiting ? <StatusChip label={waiting} tone="warning" /> : said}
      trailing={trailingOf(props)}
      className={isFirst ? "border-t-0" : undefined}
      testID={testID}
    />
  );
}
