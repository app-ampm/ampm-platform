import { View } from "react-native";

import { Icon, Row, Skeleton, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { lookLines, type LookLine } from "./guest-import.format";
import type { OpenImportForm } from "./use-guest-import-form";

function Line({ line }: { readonly line: LookLine }) {
  return (
    <Row
      gap={3}
      align="start"
      role="listitem"
      className="border-t border-subtle py-2.5"
      testID={`guest-import-look-${line.key}`}
    >
      <Icon
        name={line.isSettled ? "check" : "alert-circle"}
        size="sm"
        tone="accent"
        className="mt-1"
      />
      <View className="min-w-0 flex-1">
        <Text weight="semibold" tone="primary" className="text-md">
          {line.title}
        </Text>
        {line.detail ? (
          <Text tone="muted" className="text-sm">
            {line.detail}
          </Text>
        ) : null}
      </View>
    </Row>
  );
}

/**
 * What the file looks like with its columns as they are said to be, counted again after each change (AGuestImport):
 * names, households, mobiles, and what the next step will ask.
 *
 *   <ImportLookPanel form={form} />
 */
export function ImportLookPanel({ form }: { readonly form: OpenImportForm }) {
  const { check, draft, opened, hasNames } = form;
  if (!hasNames || check.isError) return null;
  return (
    <Panel title="Looks like this" testID="guest-import-look">
      {check.data ? (
        <View role="list" aria-busy={check.isPlaceholderData}>
          {lookLines(opened.file, check.data, draft).map((line) => (
            <Line key={line.key} line={line} />
          ))}
        </View>
      ) : (
        <Skeleton className="h-40 w-full" testID="guest-import-look-loading" />
      )}
    </Panel>
  );
}
