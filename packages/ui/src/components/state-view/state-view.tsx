import { Platform, View, type AccessibilityProps, type ViewProps } from "react-native";

import { announcementText, useAnnounce } from "../../hooks/use-announce";
import { isHiddenFromVoiceOver } from "../../lib/accessibility-hidden";
import { cn } from "../../lib/cn";
import type { PageHref } from "../link/page-press";
import type { SceneName } from "../../lib/scenes";
import { useGround } from "../../theme/ground";
import type { Ground } from "../../theme/ground.types";
import { ArchImage } from "../arch-image";
import { Button, type ButtonVariant } from "../button";
import { Card, type CardTone } from "../card";
import { Icon, type IconName, type IconTone } from "../icon";
import { Row } from "../layout";
import { Text } from "../text";
import { STATE_PICTURE, stateViewStyles } from "./state-view.styles";

/** Plain unless the state's action is the screen's one gold action (the screen decides). */
export type StateActionVariant = "primary" | "secondary";

export interface StateAction {
  readonly label: string;
  readonly onPress: () => void;
  /** The page it opens, where it opens one: the button is then a link. */
  readonly href?: PageHref | undefined;
  readonly loading?: boolean | undefined;
  readonly variant?: StateActionVariant | undefined;
}

export interface StateViewProps extends ViewProps {
  /** Drawn at 40 for a state that isn't an empty list: no signal, a lock, a failed load. */
  readonly icon?: IconName | undefined;
  readonly iconTone?: IconTone | undefined;
  /** The picture in the arch over an empty state; it takes the icon's place. */
  readonly scene?: SceneName | undefined;
  readonly title: string;
  readonly description?: string | undefined;
  readonly action?: StateAction | undefined;
  /** A second way forward, quieter: "Clear filters" beside "Show those two". */
  readonly secondaryAction?: StateAction | undefined;
  /**
   * Announce the title and description when the view appears (ErrorState): every platform speaks
   * both, through role alert on the web, a live region on Android and useAnnounce on iOS.
   */
  readonly announce?: boolean | undefined;
  /** `paper` (default) on the page; `flat` for a state inside another card. */
  readonly tone?: Extract<CardTone, "night" | "flat" | "paper"> | undefined;
  readonly className?: string;
}

type AnnounceProps = Pick<AccessibilityProps, "accessibilityRole" | "accessibilityLiveRegion">;

/** Makes the title and description group an alert, plus a live region on Android, to announce. */
function announceProps(announce: boolean): AnnounceProps {
  if (!announce) return {};
  // Android reads role alert as a role description only, so its live region is what speaks there;
  // the web keeps the alert alone, since a polite live region would soften its assertive default.
  return Platform.OS === "android"
    ? { accessibilityRole: "alert", accessibilityLiveRegion: "polite" }
    : { accessibilityRole: "alert" };
}

/** What the card's own main button is: solid midnight on paper, an outline inside another card. */
function plainVariant(tone: StateViewProps["tone"], ground: Ground): ButtonVariant {
  if (tone !== "paper") return "secondary";
  // On a light page the night button is a light one.
  return ground === "day" ? "ink" : "night";
}

type StateActionsProps = Pick<StateViewProps, "action" | "secondaryAction" | "tone">;

function StateActions({ action, secondaryAction, tone }: StateActionsProps) {
  const ground = useGround();
  if (!action && !secondaryAction) return null;
  return (
    <Row gap={2.5} wrap className="mt-1">
      {action ? (
        <Button
          variant={action.variant === "primary" ? "primary" : plainVariant(tone, ground)}
          onPress={action.onPress}
          href={action.href}
          loading={action.loading ?? false}
        >
          {action.label}
        </Button>
      ) : null}
      {secondaryAction ? (
        <Button
          variant="secondary"
          size="sm"
          onPress={secondaryAction.onPress}
          href={secondaryAction.href}
          loading={secondaryAction.loading ?? false}
        >
          {secondaryAction.label}
        </Button>
      ) : null}
    </Row>
  );
}

/** What the arch stands on, by the card's tone. */
const BEHIND = { paper: "surface", night: "elevated", flat: "inset" } as const;

type StateMarkProps = Pick<StateViewProps, "scene" | "icon" | "iconTone"> & {
  readonly tone: keyof typeof BEHIND;
};

function StateMark({ scene, icon, iconTone, tone }: StateMarkProps) {
  if (scene) {
    return <ArchImage scene={scene} edge="gold" behind={BEHIND[tone]} {...STATE_PICTURE} />;
  }
  return icon ? <Icon name={icon} size="2xl" tone={iconTone ?? "primary"} /> : null;
}

/**
 * The shape behind EmptyState, ErrorState and OfflineState: a paper card with a picture in the arch or
 * a large icon, a headline that says what is true, one sentence, and a way forward. With `announce`, the
 * title and description are spoken when the view appears.
 *
 *   <StateView icon="lock" title="Finance isn't part of your role" description="Ask a Super Admin." />
 */
export function StateView({
  icon,
  iconTone,
  scene,
  title,
  description,
  action,
  secondaryAction,
  announce = false,
  tone = "paper",
  className,
  ...rest
}: StateViewProps) {
  useAnnounce(
    announcementText(title, description),
    announce && !isHiddenFromVoiceOver({ ...rest, className }),
  );
  return (
    <Card tone={tone} padding="none" className={cn(stateViewStyles, className)} {...rest}>
      <StateMark scene={scene} icon={icon} iconTone={iconTone} tone={tone} />
      {/* One group around the title and description, so the web alert and the Android live
          region speak what useAnnounce says on iOS: the title too, description or not. */}
      <View className="gap-2.5 self-stretch" {...announceProps(announce)}>
        <Text variant="heading" className="md:text-3xl">
          {title}
        </Text>
        {description ? <Text className="max-w-xl">{description}</Text> : null}
      </View>
      <StateActions action={action} secondaryAction={secondaryAction} tone={tone} />
    </Card>
  );
}
