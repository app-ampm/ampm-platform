import { Stack, Text } from "@ampm/ui";

export interface TwoLineCellProps {
  readonly title: string;
  readonly detail: string;
}

/**
 * A row's name over a quieter line that says more of it.
 *
 *   render: ({ vendor, category }) => <TwoLineCell title={vendor.name} detail={category} />
 */
export function TwoLineCell({ title, detail }: TwoLineCellProps) {
  return (
    <Stack>
      <Text weight="bold" numberOfLines={2}>
        {title}
      </Text>
      <Text tone="muted" className="text-md" numberOfLines={2}>
        {detail}
      </Text>
    </Stack>
  );
}
