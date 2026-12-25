import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform, View, type LayoutChangeEvent } from "react-native";

import { motionBezier, motionMs } from "@ampm/tokens";

import { uiCopy } from "../../copy";
import { announcementText, politeLiveRegion, useAnnounce } from "../../hooks/use-announce";
import { useReducedMotion } from "../../hooks/use-reduced-motion";
import { AnimatedView } from "../../lib/animated-view";
import type { Ground } from "../../theme/ground.types";
import { Button } from "../button";
import { TextAction } from "../callout/text-action";
import { Icon, type IconName, type IconTone } from "../icon";
import { Text } from "../text";
import { toastFrameStyles, toastRowStyles, toastStyles, toastViewportStyles } from "./toast.styles";
import type { ToastItem, ToastReach, ToastTone, ToastViewportProps } from "./toast.types";

// react-native-web has no native animated module; the JS driver is the only one on the web.
const NATIVE_DRIVER = Platform.OS !== "web";

/** A toast drops in from 8 points above, easing out. */
const ENTER_OFFSET = -8;
const ENTER_EASING = Easing.bezier(...motionBezier.decelerate);

/** The leading icon carries the tone: peacock for done, the alert colour for a problem, plain for a note. */
export const toastIcons: Record<ToastTone, { readonly name: IconName; readonly tone: IconTone }> = {
  neutral: { name: "info", tone: "primary" },
  info: { name: "info", tone: "primary" },
  success: { name: "check-circle", tone: "highlight" },
  warning: { name: "alert-triangle", tone: "alert" },
  danger: { name: "alert-circle", tone: "alert" },
};

/**
 * The toasts, newest first, under the status bar, each a paper card with its tone icon. Mounted by
 * ToastProvider on the page and by ToastLayer in a window over it, never both at once; screens call
 * `useToast().show(...)`.
 *
 *   <ToastViewport items={items} onDismiss={dismiss} topInset={insets.top} arrived={arrived} />
 */
export function ToastViewport({
  items,
  ground,
  onDismiss,
  dismissLabel = uiCopy.dismiss,
  topInset,
  arrived,
  onReach,
}: ToastViewportProps & ToastReach) {
  if (items.length === 0) return null;
  const onLayout = ({ nativeEvent }: LayoutChangeEvent) =>
    onReach?.(topInset + nativeEvent.layout.height);
  return (
    <View
      // Absolute: toasts float over the screen under the status bar and never take layout space.
      className={toastViewportStyles}
      style={{ top: topInset }}
      onLayout={onLayout}
      pointerEvents="box-none"
      testID="toast-viewport"
    >
      {items.map((item) => (
        <ToastCard key={item.id} {...{ item, ground, onDismiss, dismissLabel, arrived }} />
      ))}
    </View>
  );
}

function ToastBody({ item, onDismiss }: { item: ToastItem; onDismiss: (id: number) => void }) {
  return (
    <View className="flex-1 gap-0.5">
      <Text variant="subheading" accessibilityRole="none">
        {item.title}
      </Text>
      {item.description ? (
        <Text variant="bodySmall" tone="body">
          {item.description}
        </Text>
      ) : null}
      {item.action ? (
        <TextAction
          label={item.action.label}
          className="mt-1.5"
          onPress={() => {
            item.action?.onPress();
            onDismiss(item.id);
          }}
        />
      ) : null}
    </View>
  );
}

interface ToastCardProps {
  readonly item: ToastItem;
  readonly ground: Ground;
  readonly onDismiss: (id: number) => void;
  readonly dismissLabel: string;
  readonly arrived: Set<number>;
}

/** Whether this is the first place the toast is drawn; it moves on when a pop-up opens or closes. */
function useIsArriving(id: number, arrived: Set<number>): boolean {
  const [isArriving] = useState(() => !arrived.has(id));
  useEffect(() => {
    arrived.add(id);
  }, [arrived, id]);
  return isArriving;
}

/** Runs the card's entrance from 0 to 1; one that has arrived, or reduced motion, starts at its end state. */
function useEnterProgress(isArriving: boolean): Animated.Value {
  const reducedMotion = useReducedMotion();
  const progress = useRef(new Animated.Value(reducedMotion || !isArriving ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: reducedMotion ? 0 : motionMs.base,
      easing: ENTER_EASING,
      useNativeDriver: NATIVE_DRIVER,
    }).start();
  }, [progress, reducedMotion]);
  return progress;
}

/** One toast: the card drops 8 as it arrives while its contents fade in. */
function ToastCard({ item, ground, onDismiss, dismissLabel, arrived }: ToastCardProps) {
  const icon = toastIcons[item.tone ?? "neutral"];
  const panel = useRef(null);
  const isArriving = useIsArriving(item.id, arrived);
  const progress = useEnterProgress(isArriving);
  // Spoken through VoiceOver on iOS, the live region of its window on the web and the card's own live
  // region on Android: a status inserted together with its text is not reliably spoken. Once: another
  // window draws the card anew, and it has been heard.
  const words = announcementText(item.title, item.description);
  useAnnounce(words, isArriving, { web: true, from: panel });
  const rise = progress.interpolate({ inputRange: [0, 1], outputRange: [ENTER_OFFSET, 0] });
  return (
    <AnimatedView
      {...(isArriving ? politeLiveRegion() : {})}
      className={toastFrameStyles}
      style={{ transform: [{ translateY: rise }] }}
      testID={`toast-${item.id}`}
    >
      <View ref={panel} className={toastStyles({ ground })} testID={`toast-${item.id}-panel`}>
        <AnimatedView
          className={toastRowStyles}
          style={{ opacity: progress }}
          testID={`toast-${item.id}-content`}
        >
          <Icon name={icon.name} tone={icon.tone} />
          <ToastBody item={item} onDismiss={onDismiss} />
          <Button
            variant="ghost"
            size="sm"
            icon="x"
            // The 44px target overlaps the padding so the row stays as tall as its first line.
            className="-my-3"
            accessibilityLabel={dismissLabel}
            onPress={() => onDismiss(item.id)}
          />
        </AnimatedView>
      </View>
    </AnimatedView>
  );
}
