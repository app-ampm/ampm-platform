// The Sales lead hooks (TW-10/TW-11, Module B CRM), re-exported whole: each file exports only its public
// hooks and query keys, so `export *` is unambiguous and the package index stays one line for them.
export * from "./use-lead";
export * from "./use-lead-activities";
export * from "./use-convert-lead";
export * from "./use-lead-demo";
export * from "./use-lead-actions";
export * from "./use-lead-funnel";
export * from "./use-lead-workspace";
export * from "./use-reference-data"; // TW-93 lead sources and service types (D-237)
