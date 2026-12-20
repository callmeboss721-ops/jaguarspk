/**
 * Ship a minimal @electric-sql/pglite runtime into the Netlify server function.
 *
 * Full package is ~26MB (extensions + maps + dual CJS/ESM). Production Neon
 * deploys with DATABASE_URL skip packing entirely. Fallback packs only the
 * files Node actually needs to `import("@electric-sql/pglite")` (~16MB wasm+js).
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  statSync,
  writeFileSync,
  rmSync,
} from "node:fs";
import { join, relative } from "node:path";

const root = process.cwd();
const pkgRoot = join(root, "node_modules", "@electric-sql", "pglite");
const functionsRoot = join(root, ".netlify", "functions-internal");

function envHasDatabaseUrl() {
  const v = (process.env.DATABASE_URL || "").trim();
  return v.length > 0;
}

function shouldSkip() {
  if (process.env.SKIP_PGLITE_PACK === "1") {
    console.log("[netlify-pack-pglite] SKIP_PGLITE_PACK=1 — skipped");
    return true;
  }
  if (envHasDatabaseUrl()) {
    console.log("[netlify-pack-pglite] DATABASE_URL set — pglite not needed, skipped");
    return true;
  }
  return false;
}

function isEssential(relPosix) {
  // package root
  if (relPosix === "package.json") return true;
  // never maps / docs / types
  if (/\.(map|md|html|d\.ts|d\.cts)$/i.test(relPosix)) return false;
  // never postgres extension archives (app migrations don't CREATE EXTENSION *)
  if (relPosix.endsWith(".tar.gz")) return false;
  // never optional entrypoints the app does not import
  if (
    relPosix.startsWith("dist/live/") ||
    relPosix.startsWith("dist/worker/") ||
    relPosix.startsWith("dist/vector/") ||
    relPosix.startsWith("dist/contrib/")
  ) {
    return false;
  }
  // only ESM + wasm/data under dist (skip duplicate CJS where both exist)
  if (relPosix.startsWith("dist/")) {
    // keep wasm/data/js chunks; drop pure .cjs when .js sibling is enough for ESM import
    if (relPosix.endsWith(".cjs")) return false;
    return true;
  }
  return false;
}

function collectEssentialFiles(dir, base = dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const abs = join(dir, name);
    const st = statSync(abs);
    const rel = relative(base, abs).split("\\").join("/");
    if (st.isDirectory()) {
      collectEssentialFiles(abs, base, out);
      continue;
    }
    if (isEssential(rel)) out.push({ abs, rel, size: st.size });
  }
  return out;
}

function findFunctionPackageRoots() {
  const roots = [];
  if (!existsSync(functionsRoot)) return roots;
  // Prefer known Nitro/Netlify handler layouts; also scan one level.
  const preferred = [
    join(functionsRoot, "___netlify-server-handler"),
    join(functionsRoot, "server"),
    functionsRoot,
  ];
  for (const p of preferred) {
    if (existsSync(p) && statSync(p).isDirectory()) roots.push(p);
  }
  for (const name of readdirSync(functionsRoot)) {
    const p = join(functionsRoot, name);
    if (!statSync(p).isDirectory()) continue;
    if (roots.includes(p)) continue;
    // only dirs that look like a function package
    if (existsSync(join(p, "package.json")) || existsSync(join(p, "server.mjs")) || existsSync(join(p, "server.js"))) {
      roots.push(p);
    }
  }
  return roots;
}

function formatMb(n) {
  return `${(n / 1024 / 1024).toFixed(2)}MB`;
}

function main() {
  if (shouldSkip()) {
    process.exit(0);
  }
  if (!existsSync(pkgRoot)) {
    console.warn("[netlify-pack-pglite] package missing:", pkgRoot);
    process.exit(0);
  }
  if (!existsSync(functionsRoot)) {
    console.warn("[netlify-pack-pglite] no functions-internal yet — nothing to pack");
    process.exit(0);
  }

  const files = collectEssentialFiles(pkgRoot);
  const total = files.reduce((a, f) => a + f.size, 0);
  const full = (() => {
    let n = 0;
    const walk = (d) => {
      for (const name of readdirSync(d)) {
        const abs = join(d, name);
        const st = statSync(abs);
        if (st.isDirectory()) walk(abs);
        else n += st.size;
      }
    };
    walk(pkgRoot);
    return n;
  })();

  const targets = findFunctionPackageRoots();
  if (targets.length === 0) {
    console.warn("[netlify-pack-pglite] no function package roots found under", functionsRoot);
    process.exit(0);
  }

  let copies = 0;
  for (const target of targets) {
    const destRoot = join(target, "node_modules", "@electric-sql", "pglite");
    // replace any previous fat copy
    if (existsSync(destRoot)) {
      rmSync(destRoot, { recursive: true, force: true });
    }
    for (const f of files) {
      const dest = join(destRoot, f.rel);
      mkdirSync(join(dest, ".."), { recursive: true });
      cpSync(f.abs, dest);
    }
    // ensure package.json points at ESM main the runtime expects
    const pkgJsonPath = join(destRoot, "package.json");
    if (existsSync(pkgJsonPath)) {
      // leave as-is from upstream; already has "exports"."." import → dist/index.js
    } else {
      writeFileSync(
        pkgJsonPath,
        JSON.stringify(
          {
            name: "@electric-sql/pglite",
            type: "module",
            exports: { ".": { import: "./dist/index.js", default: "./dist/index.js" } },
          },
          null,
          2,
        ),
      );
    }
    console.log(
      `[netlify-pack-pglite] packed ${files.length} files ${formatMb(total)} (was ~${formatMb(full)}) -> ${destRoot}`,
    );
    copies++;
  }
  console.log(`[netlify-pack-pglite] done copies=${copies} saved≈${formatMb(Math.max(0, full - total))} per copy`);
}

main();
