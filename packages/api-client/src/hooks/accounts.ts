// The client-account hooks (TW-12, Module B CRM), re-exported whole: each file exports only its public
// hooks and query keys, so `export *` is unambiguous and the package index stays one line for them.
export * from "./use-accounts";
export * from "./use-account-actions"; // edit an account and its contacts, invite links
export * from "./use-account-access"; // pause a client's account, open it again (D-267)
