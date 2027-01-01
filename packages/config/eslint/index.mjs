// AMPM's ESLint flat config (docs/engineering/standards.md §2.2, .claude/rules/code.md). The root
// eslint.config.mjs re-exports it; every workspace's `lint` script runs `eslint .`, and the two apps,
// packages/ui and packages/web-forms then run the Tailwind class audit (../tailwind/class-audit.mjs).
import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import prettier from "eslint-config-prettier";
import importX from "eslint-plugin-import-x";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

import { boundaries } from "./boundaries.mjs";

// Tailwind arbitrary values and properties: `w-[137px]`, `bg-[#333]`, `[mask-type:luminance]`, `[&>*]:p-2`.
// Any bracketed segment inside a class string is one; a missing step becomes a token instead (styling.md).
const ARBITRARY = String.raw`/\[[^\]\s]+\]/`;
const CLASS_ATTRIBUTE = "JSXAttribute[name.name=/[cC]lassName$/]";
const CLASS_CALL = "CallExpression[callee.name=/^(cn|cva|variants|clsx|twMerge)$/]";
const ARBITRARY_MESSAGE =
  "Arbitrary Tailwind values are forbidden (styling.md): add a token to packages/tokens instead.";

export const arbitraryValueSelectors = [
  { selector: `${CLASS_ATTRIBUTE} Literal[value=${ARBITRARY}]`, message: ARBITRARY_MESSAGE },
  {
    selector: `${CLASS_ATTRIBUTE} TemplateElement[value.raw=${ARBITRARY}]`,
    message: ARBITRARY_MESSAGE,
  },
  { selector: `${CLASS_CALL} Literal[value=${ARBITRARY}]`, message: ARBITRARY_MESSAGE },
  { selector: `${CLASS_CALL} TemplateElement[value.raw=${ARBITRARY}]`, message: ARBITRARY_MESSAGE },
];

export const hexColourSelector = {
  selector: "Literal[value=/^#[0-9a-fA-F]{3,8}$/]",
  message: "Hex colours live only in packages/tokens (styling.md); use a semantic class or token.",
};

// A hint that reads like an answer: a number, an address, or a name, each word with its capital. In grey
// it passes for what somebody typed. (\x2F is a slash, which a selector's pattern can't hold.)
const ANSWER = String.raw`/^(?!e\.g\. |Search$)(?:.*(?:\d|@|:\x2F{2}\w)|\p{Lu}[\p{L}’]*(?: \p{Lu}[\p{L}’]*)*$)/u`;
const ANSWER_MESSAGE =
  "An empty box must look empty (behaviour.md): start an example with 'e.g. ', or say what to do, 'Choose a date'.";

export const answerLikeHintSelectors = [
  {
    selector: `JSXAttribute[name.name=/[pP]laceholder$/] Literal[value=${ANSWER}]`,
    message: ANSWER_MESSAGE,
  },
  {
    selector: `Property[key.name=/[pP]laceholder$/] > Literal[value=${ANSWER}]`,
    message: ANSWER_MESSAGE,
  },
];

// Hermes, the engine of both phone apps, has none of these (asked of it on 26 December 2026, SDK 58). A browser
// and Node do, so the type check and every test pass, and the page crashes on a phone alone (D-396).
export const phoneEngineSelectors = [
  {
    selector: "MemberExpression[property.name='toSorted']",
    message: "The phone apps' engine has no toSorted: copy and sort, [...list].sort(…).",
  },
  {
    selector: "MemberExpression[object.name='Array'][property.name='fromAsync']",
    message: "The phone apps' engine has no Array.fromAsync: collect with a loop.",
  },
  {
    selector:
      "MemberExpression[object.name='Intl'][property.name=/^(PluralRules|ListFormat|RelativeTimeFormat|DisplayNames|Segmenter)$/]",
    message: "The phone apps' engine has no such Intl part: use the words in packages/core.",
  },
];

// Prisma's own way to go on with a list reads the last row of the page before again. Once that row has left the list or
// moved in it, the next page passes over rows or shows none (D-474).
export const listCursorSelector = {
  selector: "Property[key.name='cursor'] > ObjectExpression.value",
  message:
    "A list goes on from its place, not from a row that may be gone: readPage (src/db/list-page.ts).",
};

// What `usePageLink` gives is for the library's own parts, which know a web link from a press. A bare Pressable hands
// both to the browser, and it opens the address of the page's file instead: "Page not found".
export const bareLinkSelector = {
  selector:
    "JSXOpeningElement[name.name='Pressable'] > JSXSpreadAttribute > CallExpression[callee.name='link']",
  message: "A Pressable that opens a page takes {...pagePress(link(href))} (@ampm/ui).",
};

const CODE = ["apps/**/*.{ts,tsx,js,mjs,cjs}", "packages/**/*.{ts,tsx,js,mjs,cjs}"];

export const ampm = defineConfig([
  globalIgnores([
    "**/node_modules/**",
    "**/dist/**",
    "**/dist-e2e/**",
    "**/.next/**",
    "**/.expo/**",
    "**/.turbo/**",
    "**/coverage/**",
    "**/expo-env.d.ts",
    // Native projects `expo prebuild` generates from app.json (D-152); never committed or edited.
    "apps/mobile/ios/**",
    "apps/mobile/android/**",
    "apps/api/src/generated/**",
    "docs/**",
    "vault/**",
    "graphify-out/**",
    "reference_docs/**",
  ]),
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: CODE,
    plugins: { "import-x": importX, "react-hooks": reactHooks },
    rules: {
      // Code standards (code.md)
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/ban-ts-comment": [
        "error",
        { "ts-expect-error": "allow-with-description" },
      ],
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
      // React Native loads images and fonts with require(); everything else is an import
      "@typescript-eslint/no-require-imports": [
        "error",
        { allow: ["\\.(png|jpe?g|gif|webp|svg|ttf|otf|woff2?)$"] },
      ],
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
      "no-console": "error",
      "max-lines": ["error", { max: 300, skipBlankLines: true, skipComments: true }],
      "max-lines-per-function": [
        "warn",
        { max: 40, skipBlankLines: true, skipComments: true, IIFEs: true },
      ],
      "no-restricted-syntax": [
        "error",
        hexColourSelector,
        ...arbitraryValueSelectors,
        ...answerLikeHintSelectors,
      ],
      // Named exports only; routes and config files are the exceptions below
      "import-x/no-default-export": "error",
      "import-x/no-duplicates": "error",
      "import-x/first": "error",
      "import-x/newline-after-import": "error",
      // Hooks
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
    },
  },
  ...boundaries,
  {
    // Node-run JavaScript: config files for Metro, Babel, Tailwind, Prettier, lefthook helpers
    files: ["**/*.{js,cjs,mjs}"],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: ["**/*.{js,cjs}"],
    languageOptions: { sourceType: "commonjs" },
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
  {
    // Default exports where the framework demands them: Expo Router and Next.js route files, config files,
    // and Playwright's global setup and teardown.
    files: [
      "apps/web/src/app/**/*.{ts,tsx}",
      "apps/mobile/src/app/**/*.{ts,tsx}",
      "apps/{web,mobile}/e2e/global-{setup,teardown}.ts",
      "**/*.config.{js,cjs,mjs,ts}",
      "**/*.config.*.{js,cjs,mjs,ts}",
    ],
    rules: { "import-x/no-default-export": "off" },
  },
  {
    // What a phone runs: the app itself and the packages it carries.
    files: [
      "apps/mobile/src/**/*.{ts,tsx}",
      "packages/{core,policy,ui,api-client}/src/**/*.{ts,tsx}",
    ],
    rules: {
      "no-restricted-syntax": [
        "error",
        hexColourSelector,
        ...arbitraryValueSelectors,
        ...answerLikeHintSelectors,
        ...phoneEngineSelectors,
        bareLinkSelector,
      ],
    },
  },
  {
    // The tokens package is where colours are written down, and its generator talks on stdout.
    files: ["packages/tokens/**/*.ts"],
    rules: { "no-restricted-syntax": ["error", ...arbitraryValueSelectors] },
  },
  {
    // Command-line scripts and seeds talk on stdout; the applications log through the structured logger.
    files: ["**/scripts/**/*.ts", "**/prisma/seed.ts"],
    rules: { "no-console": "off" },
  },
  {
    // NestJS injects by the class named in a constructor parameter, read from decorator metadata at run
    // time, so an import that looks type-only to the linter is a value import. The fixer would break DI.
    files: ["apps/api/**/*.ts"],
    rules: { "@typescript-eslint/consistent-type-imports": "off" },
  },
  {
    files: ["apps/api/src/**/*.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        hexColourSelector,
        ...arbitraryValueSelectors,
        ...answerLikeHintSelectors,
        listCursorSelector,
      ],
    },
  },
  {
    files: ["**/*.{test,spec}.{ts,tsx}", "**/test/**/*.ts", "**/jest.setup.cjs"],
    languageOptions: { globals: { ...globals.jest } },
    rules: { "max-lines-per-function": "off", "no-console": "off" },
  },
  prettier,
]);
