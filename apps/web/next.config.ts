import path from "node:path";

import type { NextConfig } from "next";

/** Every path but the pages behind a private link, the hotel form's and the guests' (middleware.ts `isPrivatePath`). */
const OUTSIDE_PRIVATE_PAGES = "/((?!(?:hotel-form|rsvp)(?:/|$)).*)";

const nextConfig: NextConfig = {
  // Shared packages ship TypeScript source; Next compiles them (docs/engineering/standards.md §2.2).
  transpilePackages: [
    "@ampm/tokens",
    "@ampm/ui",
    "@ampm/core",
    "@ampm/policy",
    "@ampm/api-client",
    "@ampm/web-forms",
  ],
  // The server image (infra/docker/web.Dockerfile) runs Next's traced standalone server, not the whole
  // workspace. Every page renders per request (D-046), so the site needs a Node server, not a static
  // export. Tracing starts at the repository root so the workspace packages and the hoisted
  // node_modules are found.
  output: "standalone",
  outputFileTracingRoot: path.join(__dirname, "../.."),
  // The repository's own rules (CLAUDE.md, .claude/rules) guide the agents; Next's generated AGENTS.md is not wanted.
  agentRules: false,
  // Our Expertise's address until the Dusk look; browsers and search engines keep the answer.
  async redirects() {
    return [{ source: "/services", destination: "/expertise", permanent: true }];
  },
  // Static security headers (the per-request CSP + nonce are set in middleware.ts); HSTS is Caddy's.
  // The hotel form's pages and the guests' send their own referrer policy (no-referrer, with noindex and no-store, from
  // middleware.ts: D-189 §8), so the site's is left off them rather than sent twice (HF-G10).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        source: OUTSIDE_PRIVATE_PAGES,
        headers: [{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }],
      },
    ];
  },
};

export default nextConfig;
