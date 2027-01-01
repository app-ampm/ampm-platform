import { Button, type ButtonProps, type ButtonSize } from "@ampm/ui";

import { useThumbSize } from "./use-thumb-size";

export interface DayButtonProps extends Omit<ButtonProps, "size"> {
  /** Its size at a desk; on a phone it is always the large one. */
  readonly atDesk?: ButtonSize | undefined;
}

/**
 * A button of the day's pages and sheets: 56 tall on a phone, which is held in one hand in the sun.
 *
 *   <DayButton fullWidth onPress={submit}>Report it</DayButton>
 */
export function DayButton({ atDesk, ...button }: DayButtonProps) {
  const size = useThumbSize(atDesk);
  return <Button {...button} size={size} />;
}
