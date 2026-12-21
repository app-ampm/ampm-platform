import { Linking } from "react-native";

import { Button, useToast, type ButtonSize, type ButtonVariant, type IconName } from "@ampm/ui";

import { mailUrl, telUrl, whatsappUrl } from "@/lib/contact-links";

export interface ContactButtonsProps {
  readonly name: string;
  readonly phone: string | null;
  readonly email: string | null;
  /** The look of the first button and of the rest: `primary` first on the card to act on. */
  readonly variants?: readonly [ButtonVariant, ButtonVariant] | undefined;
  readonly size?: ButtonSize | undefined;
  /** Each button takes an equal share of the row, as on a phone's card. */
  readonly isShared?: boolean | undefined;
  readonly testID?: string | undefined;
}

interface Way {
  readonly key: "call" | "whatsapp" | "email";
  readonly label: string;
  readonly spoken: string;
  readonly icon: IconName;
  readonly url: string;
}

/** Call and WhatsApp for someone with a mobile; Email for someone without one. */
function waysToReach({ name, phone, email }: ContactButtonsProps): readonly Way[] {
  const tel = telUrl(phone);
  const whatsapp = whatsappUrl(phone);
  const mail = mailUrl(email);
  return [
    tel ? { key: "call", label: "Call", spoken: `Call ${name}`, icon: "phone", url: tel } : null,
    whatsapp
      ? {
          key: "whatsapp",
          label: "WhatsApp",
          spoken: `Write to ${name} on WhatsApp`,
          icon: "message",
          url: whatsapp,
        }
      : null,
    !tel && mail
      ? { key: "email", label: "Email", spoken: `Email ${name}`, icon: "mail", url: mail }
      : null,
  ].filter((way): way is Way => way !== null);
}

/**
 * Reach someone from their card or page (Team-Leads, Admin-Lead): Call and WhatsApp when AMPM has their
 * mobile, Email otherwise; nothing without either. Each opens the device's own app.
 *
 *   <ContactButtons name={lead.name} phone={lead.phone} email={lead.email} size="sm" isShared />
 */
export function ContactButtons(props: ContactButtonsProps) {
  const { variants = ["secondary", "secondary"], size, isShared = false, testID } = props;
  const toast = useToast();
  const open = (way: Way): void => {
    Linking.openURL(way.url).catch(() =>
      toast.show({ title: `This device can’t open ${way.label}`, tone: "danger" }),
    );
  };
  return waysToReach(props).map((way, index) => (
    <Button
      key={way.key}
      variant={variants[index === 0 ? 0 : 1]}
      size={size}
      icon={way.icon}
      onPress={() => open(way)}
      accessibilityLabel={way.spoken}
      className={isShared ? "flex-1" : undefined}
      testID={testID ? `${testID}-${way.key}` : undefined}
    >
      {way.label}
    </Button>
  ));
}
