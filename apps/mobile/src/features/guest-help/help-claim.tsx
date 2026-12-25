import { useState } from "react";

import { useMatchGuestHelp } from "@ampm/api-client";
import { Button, Stack, Text } from "@ampm/ui";

import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import type { HelpHolderProps } from "./help-holder";
import { HouseholdLink } from "./household-link";
import { HouseholdPick, type HouseholdChoice } from "./household-pick";

/**
 * Says who somebody is whom the list does not know, or whose link has stopped: their household, a link of their own for
 * the second, and then their name and number open it (AC-10.12).
 *
 *   {isClaim(item) ? <HelpClaim key={item.id} projectId={projectId} item={item} /> : null}
 */
export function HelpClaim({ projectId, item }: HelpHolderProps) {
  const { links } = useGuestPermissions();
  const [household, setHousehold] = useState<HouseholdChoice | null>(null);
  const [isTried, setIsTried] = useState(false);
  const match = useMatchGuestHelp(projectId, item.id);
  const change = useSheetChange(() => undefined);
  const needsLink = item.kind === "new_link" && links.canMake;
  const submit = (): void => {
    if (household === null) return setIsTried(true);
    if (match.isPending) return;
    change(match, household.id, () => ({
      title: `${item.name} is with ${household.name} now`,
      tone: "success",
    }));
  };
  return (
    <Stack gap={4}>
      <HouseholdPick
        projectId={projectId}
        maybe={item.maybe}
        value={household}
        onChange={setHousehold}
        errorText={isTried && household === null ? "Choose their household" : undefined}
      />
      {needsLink && household ? (
        <HouseholdLink key={household.id} projectId={projectId} household={household} />
      ) : null}
      <Text tone="muted" className="text-md">
        Ring them first if you aren’t sure. Their name and number open this household’s reply after
        that.
      </Text>
      <Button fullWidth icon="check" loading={match.isPending} onPress={submit} testID="help-match">
        It’s them
      </Button>
    </Stack>
  );
}
