import type { ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button, Row } from "@ampm/ui";

import { ClockOverPicture } from "@/components/clock-over-picture";

/** The round button back to the list the enquiry was opened from, and what a screen reader calls it. */
export interface WayBack {
  readonly onPress: () => void;
  readonly label: string;
}

export interface EnquiryFrameProps {
  /** Fills the space behind the controls: give it `absolute inset-0`. */
  readonly picture: ReactNode;
  /** The round back button over the picture; none beside the list at a desk. */
  readonly back?: WayBack | undefined;
  /** On a phone, over the picture at the right: where the enquiry stands. */
  readonly chip?: ReactNode;
  readonly children: ReactNode;
  readonly testID?: string | undefined;
}

/**
 * The card an enquiry is read on: its hotel's picture along the top, then the words. At a desk a night
 * card (Admin-Enquiries); on a phone the picture runs up under the status bar and the words stand on a
 * sheet that laps over its foot (Team-Enquiry). One tree at every width, so what is open or half typed
 * inside it stays when the window crosses 768 or 1024.
 */
export function EnquiryFrame({ picture, back, chip, children, testID }: EnquiryFrameProps) {
  const insets = useSafeAreaInsets();
  return (
    <View className="md:overflow-hidden md:rounded-3xl md:bg-surface-elevated" testID={testID}>
      <View className="overflow-hidden" style={{ paddingTop: back ? insets.top : 0 }}>
        {back ? <ClockOverPicture /> : null}
        {picture}
        <Row justify="between" align="start" className="h-48 px-4.5 pt-2 md:h-40 md:px-7 md:pt-5">
          {back ? (
            <Button
              variant="paper"
              size="sm"
              icon="arrow-left"
              accessibilityLabel={back.label}
              onPress={back.onPress}
            />
          ) : null}
          {chip}
        </Row>
      </View>
      <View className="-mt-8 gap-4 rounded-t-3xl bg-surface px-4.5 pt-6 md:mt-0 md:rounded-t-none md:bg-transparent md:px-7 md:pb-7">
        {children}
      </View>
    </View>
  );
}
