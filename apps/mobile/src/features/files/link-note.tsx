import { Icon, Row, Text } from "@ampm/ui";

/**
 * Under a list of files: how long a link to one works, and what follows from that (Admin-Files, Portal-Files).
 *
 *   <LinkNote>Each link works for 15 minutes, so a forwarded message can’t open them later.</LinkNote>
 */
export function LinkNote({ children }: { readonly children: string }) {
  return (
    <Row gap={2.5} align="start">
      <Icon name="lock" size="sm" tone="muted" />
      <Text tone="muted" className="min-w-0 flex-1">
        {children}
      </Text>
    </Row>
  );
}
