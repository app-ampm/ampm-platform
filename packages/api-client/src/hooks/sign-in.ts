// Every way in (Module A), re-exported whole: each file exports only its public hooks, so `export *` is
// unambiguous and the package index stays one line for them.
export * from "./use-staff-sign-in";
export * from "./use-client-sign-in";
export * from "./use-account-setup"; // invitations, activation and password resets
export * from "./use-activate";
export * from "./use-dev-login"; // development sign-in only
export * from "./use-dev-otp"; // development sign-in only
