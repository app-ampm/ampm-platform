import { Button, Text } from "@ampm/ui";

import { NotePanel } from "@/components/note-panel";
import { Panel } from "@/components/panel";

/**
 * What stands beside a wedding's files (AFilesTeam): adding one, for whoever may, and where the ID papers are, which
 * somebody would otherwise look for here (D-392).
 *
 *   <FilesBeside onAdd={canAdd ? open : undefined} />
 */
export function FilesBeside({ onAdd }: { readonly onAdd: (() => void) | undefined }) {
  return (
    <>
      {onAdd ? (
        <Panel tone="ivory" title="Add a file">
          <Text className="pb-2 text-md">
            A new file stays with the team. You share it with the family after, when it’s ready.
          </Text>
          <Button size="lg" fullWidth onPress={onAdd} testID="file-add">
            Choose a file
          </Button>
        </Panel>
      ) : null}
      <NotePanel
        icon="lock"
        title="ID papers aren’t here"
        text="They’re kept on each household’s page. Only people a Super Admin has allowed can open them."
      />
    </>
  );
}
