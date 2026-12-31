import type { ReactNode } from "react";
import { View } from "react-native";

import { Card, Icon, Text, type IconName } from "@ampm/ui";

export interface ActionBannerProps {
  readonly icon: IconName;
  readonly title: string;
  /** One sentence of why, or what to do. */
  readonly children?: string | undefined;
  /** The one thing to do about it: an `ink` Button. */
  readonly action?: ReactNode;
  readonly testID?: string | undefined;
}

/**
 * The ivory band over a team page's content (Admin-Lead, Admin-Enquiries): the one thing that needs
 * someone now, and the button that answers it. One a page; nothing to do, no band.
 *
 *   <ActionBanner icon="phone" title="Call Rohit today" action={<Button variant="ink">Call</Button>}>
 *     He asked whether prices are for a night or the weekend.
 *   </ActionBanner>
 */
export function ActionBanner({ icon, title, children, action, testID }: ActionBannerProps) {
  return (
    <Card
      tone="gold"
      className="gap-3 rounded-xl p-4.5 md:flex-row md:items-center md:gap-5 md:rounded-2xl md:px-5.5 md:py-4"
      testID={testID}
    >
      <View className="min-w-0 flex-row items-center gap-3 md:flex-1 md:gap-5">
        <Icon name={icon} size="lg" />
        <View className="min-w-0 flex-1">
          <Text weight="extrabold" className="text-lg">
            {title}
          </Text>
          {children ? <Text weight="semibold">{children}</Text> : null}
        </View>
      </View>
      {action}
    </Card>
  );
}
