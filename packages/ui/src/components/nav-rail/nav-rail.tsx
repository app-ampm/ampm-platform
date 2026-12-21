import { Fragment, type ReactNode } from "react";
import { ScrollView, View, type ViewProps } from "react-native";

import { uiCopy } from "../../copy";
import { cn } from "../../lib/cn";
import {
  NavRailEntry,
  NavRailPageLink,
  NavRailToggle,
  type NavRailItem,
  type NavRailPage,
} from "./nav-rail-item";
import {
  navRailDividerStyles,
  navRailFooterStyles,
  navRailHeaderStyles,
  navRailStyles,
} from "./nav-rail.styles";

export interface NavRailProps extends Omit<ViewProps, "children"> {
  /** The areas the person's role grants (packages/policy decides; the server still refuses the rest). */
  readonly items: ReadonlyArray<NavRailItem>;
  /** The key of the area whose screen is showing. */
  readonly activeKey: string;
  /** Called with the pressed area's key; the app navigates. */
  readonly onSelect: (key: string) => void;
  /** The key of the page showing inside the open area, when that area lists its pages. */
  readonly activePageKey?: string | undefined;
  /** Called with the pressed page's key. */
  readonly onSelectPage?: ((key: string) => void) | undefined;
  /** Above the areas: the AMPM wordmark (pass a compact mark when collapsed). */
  readonly header?: ReactNode;
  /** Below the areas: the signed-in person and sign-out. */
  readonly footer?: ReactNode;
  /** Icons only, 80 wide: the admin workspace between 768 and 1199 (the app decides, from useBreakpoint). */
  readonly collapsed?: boolean | undefined;
  /** Shows the collapse toggle; called when it is pressed. */
  readonly onToggleCollapsed?: (() => void) | undefined;
  /** Names the navigation landmark; defaults to "Workspace navigation". */
  readonly accessibilityLabel?: string | undefined;
  /** The toggle's spoken labels; default "Collapse navigation" and "Expand navigation". */
  readonly collapseLabel?: string | undefined;
  readonly expandLabel?: string | undefined;
  /** What a count sounds like after the area's label; defaults to "2 waiting". */
  readonly badgeLabel?: ((count: number) => string) | undefined;
  readonly className?: string;
}

function spokenLabel(item: NavRailItem, badgeLabel: (count: number) => string): string {
  const parts = [item.label];
  if (item.count !== undefined) parts.push(String(item.count));
  if (item.badge !== undefined && item.badge > 0) parts.push(badgeLabel(item.badge));
  return parts.join(", ");
}

function part(testID: string | undefined, name: string): string | undefined {
  return testID ? `${testID}-${name}` : undefined;
}

interface AreaPagesProps {
  readonly pages: ReadonlyArray<NavRailPage>;
  readonly activePageKey: string | undefined;
  readonly onSelectPage: (key: string) => void;
  readonly testID: string | undefined;
}

/** The open area's own pages, under it. */
function AreaPages({ pages, activePageKey, onSelectPage, testID }: AreaPagesProps) {
  return (
    <View className="gap-0.5 pb-2">
      {pages.map((page) => (
        <NavRailPageLink
          key={page.key}
          page={page}
          active={page.key === activePageKey}
          onSelect={onSelectPage}
          testID={part(testID, `page-${page.key}`)}
        />
      ))}
    </View>
  );
}

interface AreaListProps {
  readonly items: ReadonlyArray<NavRailItem>;
  readonly activeKey: string;
  readonly onSelect: (key: string) => void;
  readonly activePageKey: string | undefined;
  readonly onSelectPage: ((key: string) => void) | undefined;
  readonly collapsed: boolean;
  readonly badgeLabel: (count: number) => string;
  readonly testID: string | undefined;
}

/**
 * The areas. The list grows to push the footer down in a full-height rail, shrinks and scrolls when
 * space runs out, and takes its content's height when the parent has none (flex-1 would collapse it).
 */
function AreaList({ items, collapsed, badgeLabel, testID, ...list }: AreaListProps) {
  const { activeKey, onSelect, activePageKey, onSelectPage } = list;
  return (
    <ScrollView className="shrink grow" contentContainerClassName="gap-0.5">
      {items.map((item) => {
        const active = item.key === activeKey;
        const pages = active && !collapsed ? item.pages : undefined;
        return (
          <Fragment key={item.key}>
            {item.startsGroup ? <View className={navRailDividerStyles({ collapsed })} /> : null}
            <NavRailEntry
              item={item}
              active={active}
              collapsed={collapsed}
              spoken={spokenLabel(item, badgeLabel)}
              onSelect={onSelect}
              testID={part(testID, item.key)}
            />
            {pages?.length && onSelectPage ? (
              <AreaPages
                pages={pages}
                activePageKey={activePageKey}
                onSelectPage={onSelectPage}
                testID={testID}
              />
            ) : null}
          </Fragment>
        );
      })}
    </ScrollView>
  );
}

interface RailEndProps {
  readonly collapsed: boolean;
  readonly footer: ReactNode;
  readonly onToggleCollapsed: (() => void) | undefined;
  readonly collapseLabel: string;
  readonly expandLabel: string;
  readonly testID: string | undefined;
}

/** The collapse toggle (when the app handles it) and the footer. */
function RailEnd({
  collapsed,
  footer,
  onToggleCollapsed,
  collapseLabel,
  expandLabel,
  testID,
}: RailEndProps) {
  return (
    <>
      {onToggleCollapsed ? (
        <NavRailToggle
          collapsed={collapsed}
          label={collapsed ? expandLabel : collapseLabel}
          onPress={onToggleCollapsed}
          testID={part(testID, "toggle")}
        />
      ) : null}
      {footer ? <View className={navRailFooterStyles({ collapsed })}>{footer}</View> : null}
    </>
  );
}

/**
 * The admin workspace's menu down the left: a night card 268 wide, the wordmark on top, one row per area
 * (the open one peacock, with its own pages under it), and the signed-in person at the foot. Presentational: the
 * app passes the areas the role grants and navigates in `onSelect`. Collapsed it shows icons only;
 * the labels stay as each button's spoken name.
 *
 *   <NavRail
 *     header={<Text variant="wordmark">AMPM</Text>}
 *     items={[
 *       { key: "home", label: "Home", icon: "home" },
 *       { key: "chat", label: "Inbox", icon: "messages", badge: 4 },
 *       { key: "leads", label: "Leads and clients", icon: "contact", startsGroup: true, pages: [
 *         { key: "/leads", label: "Leads" }, { key: "/leads/accounts", label: "Client accounts" },
 *       ] },
 *     ]}
 *     activeKey="home"
 *     onSelect={(key) => router.navigate(AREA_ROUTES[key])}
 *     collapsed={!isDesktop}
 *     footer={<SignedInPerson … />}
 *   />
 */
export function NavRail({
  items,
  activeKey,
  onSelect,
  activePageKey,
  onSelectPage,
  header,
  footer,
  collapsed = false,
  onToggleCollapsed,
  accessibilityLabel = uiCopy.navRail.label,
  collapseLabel = uiCopy.navRail.collapse,
  expandLabel = uiCopy.navRail.expand,
  badgeLabel = uiCopy.navRail.badge,
  className,
  testID,
  ...rest
}: NavRailProps) {
  const list = { items, activeKey, onSelect, activePageKey, onSelectPage, collapsed, badgeLabel };
  const end = { collapsed, footer, onToggleCollapsed, collapseLabel, expandLabel, testID };
  return (
    <View
      role="navigation"
      accessibilityLabel={accessibilityLabel}
      className={cn(navRailStyles({ collapsed }), className)}
      testID={testID}
      {...rest}
    >
      {header ? <View className={navRailHeaderStyles({ collapsed })}>{header}</View> : null}
      <AreaList {...list} testID={testID} />
      <RailEnd {...end} />
    </View>
  );
}
