/** Every e2e run uses the local identity provider against the test database. */
import { asApi } from "./api-login.js";
import { loadDotEnv } from "./dotenv.js";
import { watchLogs } from "./log-watch.js";

loadDotEnv();
process.env["NODE_ENV"] = "test";
// The rate-limit e2e asserts the in-memory limiter; a REDIS_URL in a developer's .env must not swap in
// the Redis store (an unreachable one fails open and breaks the assertion; a reachable one is mutated).
delete process.env["REDIS_URL"];
// Nor is a developer's restricted store the tests': the suites that need one set up their own (`setUpStores`), and the
// others show what a server without one says (D-392).
delete process.env["RESTRICTED_STORE_DIR"];
delete process.env["RESTRICTED_STORE_KEY"];
process.env["IDENTITY_PROVIDER"] = "local";
process.env["IDENTITY_LOCAL_SECRET"] ??= "e2e-local-secret-that-is-long-enough-for-hs256";
// Everything the server would ever log, for `watchLogs` to look through.
process.env["LOG_LEVEL"] = "debug";
// The subscription/payment e2e exercises the in-process stub gateway (a genuine HMAC, no network); a
// developer's .env that sets PAYMENT_PROVIDER=razorpay must not swap in the real adapter under test.
process.env["PAYMENT_PROVIDER"] = "stub";
const testUrl = process.env["DATABASE_URL_TEST"];
if (!testUrl)
  throw new Error("DATABASE_URL_TEST is required for the e2e tests (a disposable PostgreSQL)");
// The API signs in as it does on the server: it may read and write rows, and only add to the history. What a test does to the
// tables themselves, it does as their owner (`as-owner.ts`).
process.env["DATABASE_URL"] = asApi(testUrl);
watchLogs(testUrl);
