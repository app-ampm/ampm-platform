import { useWeddingFunctions } from "@ampm/api-client";
import { dayOfWeek, type WeddingProjectStaffView } from "@ampm/core";
import { Button, Grid, Section, SectionError, Stack, Text } from "@ampm/ui";

import { weddingFunctionsHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { FunctionTile } from "./function-tile";
import { functionsByDay } from "./functions.format";
import { useFunctionChecks } from "./use-function-checks";
import { useFunctionPermissions } from "./use-function-permissions";

const MOST_COLUMNS = 4;
const TITLE = "The functions, day by day";

interface WeddingProps {
  readonly wedding: WeddingProjectStaffView;
}

function AllFunctions({ wedding }: WeddingProps) {
  const link = usePageLink();
  return (
    <Button
      variant="link"
      size="sm"
      {...link(weddingFunctionsHref(wedding.id))}
      accessibilityLabel="See all the functions"
      testID="wedding-functions-link"
    >
      See all
    </Button>
  );
}

/**
 * The days of the wedding on its first page (AWedding's "The weekend"): each day with its functions and how ready each
 * is, opening their pages. Nothing until there is one, and never a cancelled one.
 *
 *   <WeddingDays wedding={wedding} />
 */
export function WeddingDays({ wedding }: WeddingProps) {
  const { canOpen } = useFunctionPermissions(wedding);
  const functions = useWeddingFunctions(wedding.id, { enabled: canOpen });
  const checks = useFunctionChecks(wedding);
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
    <Section
      title={TITLE}
      trailing={<AllFunctions wedding={wedding} />}
      testID="wedding-functions-by-day"
    >
      <Grid columns={{ base: 1, md: Math.min(across, 2), lg: across }} gap={6}>
        {days.map(({ day, functions: onDay }) => (
          <Stack key={day} gap={3}>
            <Text weight="semibold" className="text-md">
              {dayOfWeek(day)}
            </Text>
            {onDay.map((fn) => (
              <FunctionTile key={fn.id} projectId={wedding.id} fn={fn} checks={checks.get(fn.id)} />
            ))}
          </Stack>
        ))}
      </Grid>
    </Section>
  );
}
