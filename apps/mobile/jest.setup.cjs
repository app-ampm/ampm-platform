// Safe-area insets without a native host; the mock reports zero insets and a phone-sized frame.
jest.mock(
  "react-native-safe-area-context",
  () => require("react-native-safe-area-context/jest/mock").default,
);

// A className stays a prop the tests can read, on the library's own components too (packages/ui/jest.setup.cjs).
jest.mock("../../packages/ui/src/lib/with-classes", () => ({
  withClasses: (component) => component,
}));

// Native modules with no host under jest-expo: the authenticator QR code drawn at activation, and the
// device keychain.
jest.mock("react-native-qrcode-svg", () => ({ __esModule: true, default: () => null }));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1,
}));

// The phone's say over pictures of the screen: taken at its word.
jest.mock("expo-screen-capture", () => ({
  preventScreenCaptureAsync: jest.fn(async () => undefined),
  allowScreenCaptureAsync: jest.fn(async () => undefined),
  enableAppSwitcherProtectionAsync: jest.fn(async () => undefined),
  disableAppSwitcherProtectionAsync: jest.fn(async () => undefined),
}));

// What a phone keeps for when there is no signal (D-412): nothing, as in a browser. The store has its own tests, on the
// SQLite Node has (lib/day-store).
jest.mock("@/lib/day-store/keeper", () => ({ DAY_KEEPER: null }));

// Push notifications: allowed, with a token, and nothing tapped. A test of the phone module itself
// (lib/push) changes these answers; screens mock "@/lib/push/push-phone" instead.
jest.mock("expo-notifications", () => ({
  AndroidImportance: { DEFAULT: 5 },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  getPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  getExpoPushTokenAsync: jest.fn(async () => ({ data: "ExponentPushToken[test]", type: "expo" })),
  unregisterForNotificationsAsync: jest.fn(async () => undefined),
  dismissAllNotificationsAsync: jest.fn(async () => undefined),
  clearLastNotificationResponse: jest.fn(),
  useLastNotificationResponse: jest.fn(() => null),
}));

// Razorpay's phone kit (D-257): its checkout never closes unless a test answers for it.
jest.mock("react-native-razorpay", () => ({
  __esModule: true,
  default: { open: jest.fn(() => new Promise(() => undefined)) },
}));
