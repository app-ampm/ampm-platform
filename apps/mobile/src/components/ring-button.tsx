import { Linking } from "react-native";

import { Button, useToast, type ButtonSize, type ButtonVariant } from "@ampm/ui";

import { telUrl } from "@/lib/contact-links";

export interface RingButtonProps {
  readonly name: string;
  readonly phone: string | null;
  /** Only the sign, at the end of a row; else with its word. */
  readonly isSign?: boolean | undefined;
  /** Says whom it rings, where more than one can be. */
  readonly isNamed?: boolean | undefined;
  readonly variant?: ButtonVariant | undefined;
  readonly size?: ButtonSize | undefined;
  readonly testID: string;
}

/**
 * Rings somebody in the device's own dialler; nothing for whoever has no number.
 *
 *   <RingButton name="Kavya Iyer" phone={home.phone} isSign testID="ring-1" />
 *   <RingButton name="Mr Solanki" phone={holder.phone} isNamed variant="ink" size="md" testID="ring-holder" />
 */
export function RingButton(props: RingButtonProps) {
  const { name, phone, isSign = false, isNamed = false, testID } = props;
  const toast = useToast();
  const url = telUrl(phone);
  if (url === null) return null;
  const ring = (): void => {
    Linking.openURL(url).catch(() =>
      toast.show({ title: "This device can’t make calls", tone: "danger" }),
    );
  };
  return (
    <Button
      variant={props.variant ?? "secondary"}
      size={props.size ?? "sm"}
      icon="phone"
      onPress={ring}
      accessibilityLabel={`Call ${name}`}
      className="self-center"
      testID={testID}
    >
      {isSign ? undefined : isNamed ? `Call ${name}` : "Call"}
    </Button>
  );
}
