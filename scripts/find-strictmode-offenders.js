const fs = require("fs");
const path = require("path");

const projectRoot = path.join(__dirname, "..");
const pkg = JSON.parse(fs.readFileSync(path.join(projectRoot, "package.json"), "utf8"));

const topLevelDeps = new Set([
  ...Object.keys(pkg.dependencies ?? {}),
  ...Object.keys(pkg.devDependencies ?? {}),
]);

// Include parent scopes so we scan nested packages too.
const scanRoots = new Set();
for (const name of topLevelDeps) {
  if (name.startsWith("@")) {
    scanRoots.add(name.split("/")[0]);
  } else {
    scanRoots.add(name);
  }
}

const nodeModules = path.join(projectRoot, "node_modules");

const dotAccess = /\b[A-Za-z_$][\w$]*\s*\.\s*(caller|callee|arguments)\b/g;
const bracketAccess = /\[\s*(['"])(caller|callee|arguments)\1\s*\]/g;

const SKIP_DIRS = new Set([
  ".git",
  ".expo",
  ".cache",
  "__tests__",
  "__mocks__",
  "test",
  "tests",
  "example",
  "examples",
  "docs",
  "doc",
  "android",
  "ios",
]);

let hits = 0;
const MAX_HITS = 50;

function walk(dir, depth = 0) {
  if (hits >= MAX_HITS) return;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const ent of entries) {
    if (hits >= MAX_HITS) return;
    if (ent.name === "node_modules") continue;
    if (SKIP_DIRS.has(ent.name)) continue;

    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      walk(p, depth + 1);
    } else if (ent.isFile()) {
      if (!/\.(js|cjs|mjs)$/.test(ent.name)) continue;
      let txt;
      try {
        txt = fs.readFileSync(p, "utf8");
      } catch {
        continue;
      }

      dotAccess.lastIndex = 0;
      bracketAccess.lastIndex = 0;
      const dotMatch = dotAccess.exec(txt);
      const bracketMatch = dotMatch ? null : bracketAccess.exec(txt);
      const match = dotMatch ?? bracketMatch;
      if (!match) continue;

      const idx = match.index;
      const line = txt.slice(0, idx).split("\n").length;
      const kind = dotMatch ? `.${dotMatch[1]}` : `[${bracketMatch[2]}]`;
      console.log(`${p}:${line} -> ${kind}`);
      hits += 1;
    }
  }
}

for (const rootName of Array.from(scanRoots).sort()) {
  const rootPath = path.join(nodeModules, rootName);
  if (!fs.existsSync(rootPath)) continue;
  walk(rootPath);
}

if (hits === 0) {
  console.log("No caller/callee/arguments property access found in scanned deps.");
} else if (hits >= MAX_HITS) {
  console.log(`Stopped after ${MAX_HITS} hits (raise MAX_HITS to continue).`);
}

