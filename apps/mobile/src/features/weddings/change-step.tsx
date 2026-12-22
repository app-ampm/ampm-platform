import { Button, Stack, Text } from "@ampm/ui";

export interface ChangeStepProps {
  readonly label: string;
  /** What pressing it does, read before it is pressed: the press is the answer. */
  readonly what: string;
  readonly isDestructive?: boolean | undefined;
  readonly isLoading: boolean;
  readonly onPress: () => void;
  readonly testID: string;
}

/**
 * One thing that can be done about a person or a place on a wedding, on its sheet: what it does, then its
 * button.
 *
 *   <ChangeStep label="Take them off" what="They can’t open it any more." isDestructive … />
 */
export function ChangeStep(props: ChangeStepProps) {
  const { label, what, isDestructive = false, isLoading, onPress, testID } = props;
  return (
    <Stack gap={2.5}>
      <Text tone="muted">{what}</Text>
      <Button
        fullWidth
        variant={isDestructive ? "destructive" : "highlight"}
        loading={isLoading}
        onPress={onPress}
        testID={testID}
      >
        {label}
      </Button>
    </Stack>
  );
}
