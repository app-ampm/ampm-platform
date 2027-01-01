import { cssInterop } from "nativewind";
import type { ComponentType } from "react";
import type { TextProps } from "react-native";

/**
 * A text of our own that takes `className` like React Native's do: NativeWind turns its classes into its `style`
 * before it is drawn, so that it can read them. Under test the classes stay a prop, as everywhere (jest.setup.cjs).
 *
 *   export const SetText = withClasses(SetTextPlain);
 */
export function withClasses(component: ComponentType<TextProps>): ComponentType<TextProps> {
  cssInterop(component, { className: "style" });
  return component;
}
