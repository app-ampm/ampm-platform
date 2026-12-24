import { useWeddingFunctions } from "@ampm/api-client";
import { dayOfWeek, type WeddingProjectStaffView } from "@ampm/core";
import { Grid, SectionError, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { FunctionCard } from "./function-card";
import { functionsByDay } from "./functions.format";
import { useFunctionPermissions } from "./use-function-permissions";

const MOST_COLUMNS = 4;

/**
 * The days of the wedding on its overview (Admin-Wedding's "The weekend"): each day with its functions, in
 * their colours, opening their pages. Nothing until there is one, and never a cancelled one.
 *
 *   <WeddingDays wedding={wedding} />
 */
export function WeddingDays({ wedding }: { readonly wedding: WeddingProjectStaffView }) {
  const { canOpen } = useFunctionPermissions(wedding);
  const functions = useWeddingFunctions(wedding.id, { enabled: canOpen });
  if (functions.isError) {
    return (
      <SectionError
        title="The functions"
        error={functions.error}
        onRetry={() => void functions.refetch()}
      />
    );
  }
  const standing = functions.data?.items.filter(({ status }) => status !== "cancelled") ?? [];
  const days = functionsByDay(standing);
  if (days.length === 0) return null;
  const across = Math.min(days.length, MOST_COLUMNS);
  return (
    <Panel title="The functions" tone="night" testID="wedding-days">
      <Grid columns={{ base: 1, md: Math.min(across, 2), lg: across }} gap={4.5}>
        {days.map(({ day, functions: onDay }) => (
          <Stack key={day} gap={2.5}>
            <Text weight="semibold" tone="muted">
              {dayOfWeek(day)}
            </Text>
            {onDay.map((fn) => (
              <FunctionCard key={fn.id} projectId={wedding.id} fn={fn} isBrief />
            ))}
          </Stack>
        ))}
      </Grid>
    </Panel>
  );
}
