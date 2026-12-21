/**
 * Proof that a surface scope works on NativeWind's native runtime (nativewind 4.2.7,
 * react-native-css-interop 0.2.7). It passed in this repository on 21 December 2026.
 *
 * Reference only: it reaches into css-interop's internals, so don't ship it as it is. To run it, copy it
 * into packages/ui/src/ with step 1 applied, then:
 *   pnpm --filter @ampm/ui exec jest --selectProjects native -- src/surface-scope.proof.test.tsx
 */
import { render, screen } from "@testing-library/react-native";
import postcss from "postcss";
import { StyleSheet, Text, View } from "react-native";
import tailwind from "tailwindcss";

const { cssToReactNativeRuntime } = require("react-native-css-interop/dist/css-to-rn");
const { injectData } = require("react-native-css-interop/dist/runtime/native/styles");
const { cssInterop } = require("react-native-css-interop");
const { jsxs } = require("react-native-css-interop/jsx-runtime");

/** Stands in for a Lucide glyph: it takes its colour as a prop, which a class can fill. */
function Glyph({ color }: { readonly color?: string }) {
  return <Text testID="glyph">{String(color)}</Text>;
}

const el = (type: unknown, props: object, ...children: unknown[]) =>
  jsxs(type, { ...props, children });
const style = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style);

const PEARL = "rgba(241, 235, 221, 1)";
const MIDNIGHT = "rgba(14, 21, 52, 1)";

it("re-points the colours for the card, everything inside it, and back", async () => {
  const raw =
    "on-paper on-night on-sangeet bg-surface bg-surface-elevated text-primary text-muted text-accent";
  const { css } = await postcss([
    tailwind({
      presets: [require("nativewind/preset"), require("@ampm/tokens/tailwind.preset")],
      content: [{ raw, extension: "html" }],
    }),
  ]).process("@tailwind base;@tailwind components;@tailwind utilities;", { from: undefined });
  injectData(cssToReactNativeRuntime(css, { inlineRem: 16 }));
  cssInterop(View, { className: "style" });
  cssInterop(Text, { className: "style" });
  cssInterop(Glyph, { className: { target: false, nativeStyleToProp: { color: true } } });

  await render(
    el(
      View,
      { testID: "night", className: "bg-surface" },
      el(Text, { testID: "night-text", className: "text-primary" }, "Night"),
      el(
        View,
        { testID: "paper", className: "on-paper bg-surface" },
        el(Text, { testID: "paper-text", className: "text-primary" }, "Paper"),
        el(Text, { testID: "paper-muted", className: "text-muted" }, "Quiet"),
        el(Glyph, { className: "text-accent" }),
        el(
          View,
          { testID: "sangeet", className: "on-sangeet bg-surface" },
          el(Text, { testID: "sangeet-text", className: "text-primary" }, "Sangeet"),
        ),
        el(
          View,
          { testID: "back", className: "on-night bg-surface-elevated" },
          el(Text, { testID: "back-text", className: "text-primary" }, "Night again"),
        ),
      ),
    ),
  );

  expect(style("night")).toMatchObject({ backgroundColor: MIDNIGHT });
  expect(style("night-text")).toMatchObject({ color: PEARL });
  // The scope applies to the element that carries it…
  expect(style("paper")).toMatchObject({ backgroundColor: PEARL });
  // …and to everything inside.
  expect(style("paper-text")).toMatchObject({ color: MIDNIGHT });
  expect(style("paper-muted")).toMatchObject({ color: "rgba(74, 78, 102, 1)" });
  // A colour that is a prop, not a style, follows when a class fills it.
  expect(screen.getByTestId("glyph").props.children).toBe("rgba(11, 95, 99, 1)");
  // Scopes nest, and `on-night` undoes them.
  expect(style("sangeet")).toMatchObject({ backgroundColor: "rgba(200, 27, 98, 1)" });
  expect(style("sangeet-text")).toMatchObject({ color: PEARL });
  expect(style("back")).toMatchObject({ backgroundColor: "rgba(26, 35, 80, 1)" });
  expect(style("back-text")).toMatchObject({ color: PEARL });
});
