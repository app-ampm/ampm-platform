/*
 * @ampm/policy: the permission matrix as code (docs/permission-matrix.md). Pure: no React, no I/O.
 * `pnpm authz:generate` rewrites src/generated/matrix.json from the document; the engine and the
 * generated authorisation suite read it.
 */

export {
  ACTION_LETTERS,
  OTHER_PRINCIPALS,
  STAFF_ROLES,
  STAFF_ROLE_CODES,
  roleFromKey,
} from "./roles";
export type { Action, PrincipalType, Scope, StaffRole, StaffRoleKey } from "./roles";
export {
  FINANCE_EXPORT_ROLES,
  NEVER_EXPORTED,
  RECORD_VISIBILITIES,
  VISIBILITY_CLASSES,
  admittedVisibilities,
} from "./classes";
export type { RecordVisibility, VisibilityClass } from "./classes";
export { principalReadableClasses, staffReadableClasses } from "./visibility";
export type { ClassContext } from "./visibility";
export {
  exportClassesOf,
  readClassesOf,
  exportShape,
  exportableClasses,
  reportExclusions,
  variantFields,
} from "./exports";
export type { ExportShape } from "./exports";
export { BOOKS_KEY, reportKey, reportRow, reportSwitch, WEDDING_REPORTS } from "./report-keys";
export type { WeddingReport } from "./report-keys";
export { canExportReport, canRunReport, canTakeBooks } from "./reports";
export { CHECKS, FIELD_GROUPS, SIDES, SUBJECTS, VIEWS, unmetConditions } from "./conditions";
export type {
  Check,
  Condition,
  ConditionFacts,
  FieldGroup,
  Side,
  Subject,
  View,
} from "./conditions";
export { KEY_ALIASES, MODULES, OUTSIDE_KEYS, RESOURCES, slugify } from "./resources";
export type { KeyAlias, OutsideKey } from "./resources";
export { CLASS_ACTIONS, VERB_ACTIONS, isAction, parsePermissionKey, permissionKey } from "./keys";
export type { ClassAction, KeyAction, ParsedKey, PermissionKey, VerbAction } from "./keys";
export { MATRIX } from "./matrix";
export type { Actor, Grant, MatrixRow, ReportExclusion, RowAlias, Transition } from "./matrix";
export {
  buildGrantableCapabilities,
  capabilityId,
  compileGrants,
  conditionSignature,
  isEscalationLocked,
} from "./catalog";
export type { GrantableCapability } from "./catalog";
export {
  GRANTABLE_CAPABILITIES,
  assignableCapabilities,
  capabilityById,
  resolveCustomGrants,
} from "./capabilities";
export type { ResolvedCustomGrants } from "./capabilities";
export {
  can,
  decide,
  decideBeforeRead,
  grantsForRole,
  holdsExplicitGrant,
  holdsKey,
  holdsKeyFor,
  permissionKeysForRole,
  readKeyFor,
} from "./engine";
export type { ExplicitGrant, PolicyPrincipal, PolicyTarget } from "./engine";
export type { Decision, DenialReason, Reach, RoleGrant } from "./evaluate";
export { clientReach, decideReach } from "./reach";
export type { ReachPrincipal } from "./reach";
export { canTransition, hasTransition } from "./transitions";
export { canMoveFunction } from "./function-day";
export { CLOSING_ITEMS, CLOSING_SUBJECTS, mayOnClosing } from "./closing";
export type { FunctionDayMove } from "./function-day";
export { EXTEND_SUBSCRIPTION_ROLES, canExtendSubscription } from "./subscription-extension";
export {
  SUSPEND_CLIENT_ACCOUNT_GUARD,
  SUSPEND_CLIENT_ACCOUNT_ROLES,
  canSuspendClientAccount,
} from "./account-suspension";
export {
  CHANGE_SUBSCRIPTION_STATUS,
  READ_SUBSCRIPTION_STATUS,
  RECORD_SUBSCRIPTION_PAYMENT,
  canRecordSubscriptionPayment,
} from "./subscription-payments";
export type { TransitionContext } from "./transitions";
export {
  CORRECT_APPROVED_AMOUNT_ROLES,
  DECIDE_VERY_LARGE_CHANGE_ROLES,
  budgetReach,
  canCorrectApprovedAmount,
  canDecideVeryLargeChange,
  costReach,
  reachesLine,
} from "./budget";
export type { BudgetAction, BudgetReach } from "./budget";
export { canMoveContract, contractReach, costEntryReach } from "./contracts";
export type { ContractAction, CostEntryAction } from "./contracts";
export {
  billReach,
  billsAcross,
  canMilestones,
  canPayOut,
  milestonesAcross,
} from "./wedding-payments";
export type { AcrossWeddings, BillAction, MilestoneAction } from "./wedding-payments";
export { canMoveRequest, canRequest, looksAfterRequest, requestReach } from "./client-requests";
export type { RequestAction, RequestFacts, RequestPeople, RequestReach } from "./client-requests";
export { canMoveTask, canTask, taskReach } from "./tasks";
export type { TaskAction, TaskPeople, TaskReach } from "./tasks";
export {
  canGiveIdentity,
  IDENTITY_DOCUMENTS,
  identityGrants,
  identityWay,
  mayBeGivenIdentity,
} from "./identity-documents";
export { STATUS_MACHINES } from "./statuses";
export type { ActorPrincipal, StatusMachine } from "./statuses";
export { resolveClientEntitlements, weddingRequestTypes } from "./entitlements";
export type {
  ClientAccountState,
  Entitlements,
  FinanceReach,
  HotelReach,
  RequestType,
  RequestTypes,
} from "./entitlements";
export { canDecideVendor, vendorDecisionsFrom } from "./vendor-options";
export { canBringDesignBack, canPutDesignAway, designStanding } from "./designs";
export type { DesignStanding } from "./designs";
export { canCloseInvitation, canReopenInvitation, invitationStanding } from "./invitations";
export type { InvitationStanding } from "./invitations";
export { canCloseMenu, canPricePlates, canReopenMenu, menuExtras, menuStanding } from "./menus";
export type { MenuExtras, MenuStanding } from "./menus";
export { canWeddingFile, weddingFileTypesFor } from "./wedding-files";
export type { WeddingFileAction } from "./wedding-files";
export {
  currentVersionOf,
  isVersionSeen,
  lastSeenVersionOf,
  versionsStanding,
} from "./shown-versions";
export type { AnyVersion, VersionsStanding } from "./shown-versions";
export {
  canFinishVendor,
  canReadDeliverables,
  canReadVendorWork,
  deliverableMoves,
  isDeliverableMove,
  vendorNextStanding,
  type VendorDeliveryFacts,
} from "./vendor-delivery";
