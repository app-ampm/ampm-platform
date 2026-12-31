import { View, type ViewProps } from "react-native";

import { uiCopy } from "../../copy";
import { announcementText, politeLiveRegion, useAnnounce } from "../../hooks/use-announce";
import { isHiddenFromVoiceOver } from "../../lib/accessibility-hidden";
import { cn } from "../../lib/cn";
import type { PageHref } from "../link/page-press";
import { Icon, type IconName } from "../icon";
import { Text } from "../text";
import { calloutStyles, type CalloutLook } from "./callout.styles";
import { TextAction } from "./text-action";

/** The product's recurring notices (ui.md) plus the generic tones. */
export type CalloutKind =
  | "indicative"
  | "requested"
  | "verified"
  | "awaiting-confirmation"
  | "offline"
  | "pending-sync"
  | "info"
  | "success"
  | "warning"
  | "danger";

export interface CalloutKindSpec {
  /** `note` for a fact, `waiting` for someone else's turn, `needs` for the reader's, `good` for safe. */
  readonly look: CalloutLook;
  readonly icon: IconName;
  /** Announced when it appears: offline, pending sync and danger. */
  readonly live: boolean;
}

export const calloutKinds: Record<CalloutKind, CalloutKindSpec> = {
  indicative: { look: "note", icon: "info", live: false },
  requested: { look: "waiting", icon: "alert-circle", live: false },
  verified: { look: "good", icon: "check-circle", live: false },
  "awaiting-confirmation": { look: "waiting", icon: "alert-circle", live: false },
  offline: { look: "good", icon: "wifi-off", live: true },
  "pending-sync": { look: "good", icon: "refresh", live: true },
  info: { look: "note", icon: "info", live: false },
  success: { look: "good", icon: "check-circle", live: false },
  warning: { look: "needs", icon: "alert-triangle", live: false },
  // Needs you: gold, never red (red is for text only).
  danger: { look: "needs", icon: "alert-circle", live: true },
};

export interface CalloutAction {
  readonly label: string;
  readonly onPress: () => void;
  /** The page it opens, where it opens one: the action is then a link. */
  readonly href?: PageHref | undefined;
}

export interface CalloutProps extends ViewProps {
  readonly kind: CalloutKind;
  /** Defaults to the kind's own title (uiCopy). */
  readonly title?: string | undefined;
  /** One or two sentences under the title. */
  readonly children?: string | undefined;
  /** A text action under the text ("Retry now"). */
  readonly action?: CalloutAction | undefined;
  readonly className?: string;
}

interface CalloutBodyProps {
  readonly heading: string;
  readonly isAlert: boolean;
  readonly children: string | undefined;
  readonly action: CalloutAction | undefined;
}

function CalloutBody({ heading, isAlert, children, action }: CalloutBodyProps) {
  return (
    <View className="flex-1 gap-1">
      <Text variant="subheading" accessibilityRole={isAlert ? "alert" : "none"}>
        {heading}
      </Text>
      {children ? (
        <Text variant="bodySmall" tone="body">
          {children}
        </Text>
      ) : null}
      {action ? <TextAction {...action} className="mt-1" /> : null}
    </View>
  );
}

/**
 * A notice for the states AMPM's screens repeat: indicative and info (a quiet card), requested and
 * awaiting confirmation (a gold line), verified, success, offline and pending sync (brown: safe),
 * warning and danger (gold: needs you). Offline, pending-sync and danger are
 * announced when they appear (their live region on Android, VoiceOver on iOS, and on the web the
 * page's live region, or role alert for danger), unless their props hide them from VoiceOver or
 * display none.
 *
 *   <Callout kind="indicative">Rates verified on 12 March; the hotel confirms on request.</Callout>
 *   <Callout kind="pending-sync" action={{ label: "Retry now", onPress: retry }}>3 changes waiting.</Callout>
 */
export function Callout({ kind, title, children, action, className, ...rest }: CalloutProps) {
  const spec = calloutKinds[kind];
  const heading = title ?? uiCopy.callout[kind];
  const isAlert = kind === "danger";
  // Android speaks the live region and VoiceOver the announcement. On the web, danger's heading is
  // an alert, which speaks as it appears; the polite kinds speak through the page's live region.
  useAnnounce(
    announcementText(heading, children),
    spec.live && !isHiddenFromVoiceOver({ ...rest, className }),
    { web: spec.live && !isAlert },
  );
  return (
    <View
      className={cn(calloutStyles({ look: spec.look }), className)}
      {...(spec.live ? politeLiveRegion() : {})}
      {...rest}
    >
      <Icon name={spec.icon} />
      <CalloutBody heading={heading} isAlert={isAlert} action={action}>
        {children}
      </CalloutBody>
    </View>
  );
}
