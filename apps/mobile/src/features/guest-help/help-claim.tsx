import { useState } from "react";

import { useMatchGuestHelp } from "@ampm/api-client";
import { Button, Stack, Text } from "@ampm/ui";

import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import type { HelpHolderProps } from "./help-holder";
import { HouseholdLink } from "./household-link";
import { HouseholdPick, type HouseholdChoice } from "./household-pick";

/**
 * Says who somebody is whom the list does not know, whom no code reached, or whose link has stopped: their household. Its
 * own link is here to send them; or their name and number open it from then on, with a code sent to that number (AC-10.12).
 *
 *   {isClaim(item) ? <HelpClaim key={item.id} projectId={projectId} item={item} /> : null}
 */
export function HelpClaim({ projectId, item }: HelpHolderProps) {
  const { links } = useGuestPermissions();
  const [household, setHousehold] = useState<HouseholdChoice | null>(null);
  const [isTried, setIsTried] = useState(false);
  const match = useMatchGuestHelp(projectId, item.id);
  const change = useSheetChange(() => undefined);
  const submit = (): void => {
    if (household === null) return setIsTried(true);
    if (match.isPending) return;
    change(match, household.id, () => ({
      title: `${item.name} is with ${household.name} now`,
      tone: "success",
    }));
  };
  return (
    <Stack gap={4.5}>
      <HouseholdPick
        projectId={projectId}
        maybe={item.maybe}
        value={household}
        onChange={setHousehold}
        errorText={isTried && household === null ? "Choose their household" : undefined}
      />
      {links.canMake && household ? (
        <HouseholdLink key={household.id} projectId={projectId} household={household} />
      ) : null}
      <Text tone="muted" className="text-md">
        Ring them first if you aren’t sure. After that, their name and number open this household’s
        reply, with a code we send to that number. If no code reaches them, send them the
        household’s own link.
      </Text>
      <Button size="lg" fullWidth loading={match.isPending} onPress={submit} testID="help-match">
        Let them in
      </Button>
    </Stack>
  );
}
