const web = require("@ampm/tokens/tailwind.preset.web");

/** @type {import("tailwindcss").Config} */
module.exports = {
  // NativeWind's preset first (React Native specifics), then AMPM's tokens: theme values live only there.
  presets: [require("nativewind/preset"), require("@ampm/tokens/tailwind.preset")],
  // In a browser the layout's steps follow its text size (`useBreakpoint` too), and the largest sizes grow only so far.
  ...(process.env.NATIVEWIND_OS === "web"
    ? { theme: { screens: web.theme.screens, fontSize: web.theme.fontSize } }
    : {}),
  content: ["./src/**/*.{ts,tsx}", "../../packages/ui/src/**/*.{ts,tsx}"],
};
