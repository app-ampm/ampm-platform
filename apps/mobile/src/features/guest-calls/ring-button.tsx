import { Linking } from "react-native";

import { Button, useToast } from "@ampm/ui";

import { telUrl } from "@/lib/contact-links";

export interface RingButtonProps {
  readonly name: string;
  readonly phone: string | null;
  /** Only the sign, at the end of a row; else with its word. */
  readonly isSign?: boolean | undefined;
  readonly testID: string;
}

/**
 * Rings somebody in the device's own dialler; nothing for whoever has no number.
 *
 *   <RingButton name="Kavya Iyer" phone={home.phone} isSign testID="ring-1" />
 */
export function RingButton({ name, phone, isSign = false, testID }: RingButtonProps) {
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
      variant="secondary"
      size="sm"
      icon="phone"
      onPress={ring}
      accessibilityLabel={`Call ${name}`}
      className="self-center"
      testID={testID}
    >
      {isSign ? undefined : "Call"}
    </Button>
  );
}
