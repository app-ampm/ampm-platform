import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

/*
 * Serves the exported portal as the web server does: a file that is there, and the one page for every other address.
 *
 *   PORTAL_PORT=3432 node e2e/support/serve-portal.mjs dist-e2e
 */

const TYPES = {
  ".css": "text/css",
  ".html": "text/html; charset=utf-8",
  ".jpg": "image/jpeg",
  ".js": "text/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".woff2": "font/woff2",
};
const folder = fileURLToPath(new URL(`../../${process.argv[2] ?? "dist"}/`, import.meta.url));

createServer((request, response) => {
  const { pathname } = new URL(request.url ?? "/", "http://portal");
  const asked = join(folder, normalize(decodeURIComponent(pathname)));
  const isFile = asked.startsWith(folder) && existsSync(asked) && statSync(asked).isFile();
  const file = isFile ? asked : join(folder, "index.html");
  response.setHeader("content-type", TYPES[extname(file)] ?? "application/octet-stream");
  createReadStream(file).pipe(response);
}).listen(Number(process.env.PORTAL_PORT ?? 3432));
