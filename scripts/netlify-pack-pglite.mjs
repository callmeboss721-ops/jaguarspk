import { cpSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const src = join(root, "node_modules", "@electric-sql");
const candidates = [
  join(root, ".netlify", "functions-internal", "___netlify-server-handler", "node_modules", "@electric-sql"),
  join(root, ".netlify", "functions-internal", "server", "node_modules", "@electric-sql"),
  join(root, ".netlify", "functions-internal", "node_modules", "@electric-sql"),
];

if (!existsSync(src)) {
  console.warn("[netlify-pack-pglite] source missing:", src);
  process.exit(0);
}

let copied = 0;
for (const dest of candidates) {
  try {
    mkdirSync(dest, { recursive: true });
    cpSync(src, dest, { recursive: true });
    console.log("[netlify-pack-pglite] copied ->", dest);
    copied++;
  } catch (e) {
    console.warn("[netlify-pack-pglite] skip", dest, String(e.message || e));
  }
}
// Also scan for any function folder under functions-internal
import { readdirSync, statSync } from "node:fs";
const base = join(root, ".netlify", "functions-internal");
if (existsSync(base)) {
  for (const name of readdirSync(base)) {
    const dir = join(base, name);
    if (!statSync(dir).isDirectory()) continue;
    const dest = join(dir, "node_modules", "@electric-sql");
    if (existsSync(dest)) continue;
    try {
      mkdirSync(dest, { recursive: true });
      cpSync(src, dest, { recursive: true });
      console.log("[netlify-pack-pglite] copied ->", dest);
      copied++;
    } catch (e) {
      console.warn("[netlify-pack-pglite] skip", dest, String(e.message || e));
    }
  }
}
console.log("[netlify-pack-pglite] done, copies=", copied);
