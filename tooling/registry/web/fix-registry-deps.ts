import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../../../apps");
const repoRoot = path.resolve(__dirname, "../../..");
const MANIFEST = path.join(rootDir, "frakment.json");
const registryDir = path.join(rootDir, "registry");
const rootPkg = JSON.parse(
  fs.readFileSync(path.join(rootDir, "package.json"), "utf8")
);
const allDeps = { ...rootPkg.dependencies, ...rootPkg.devDependencies };

const versionMap = { ...allDeps };
for (const dir of fs.readdirSync(path.join(repoRoot, "packages"))) {
  const pkgPath = path.join(repoRoot, "packages", dir, "package.json");
  if (!fs.existsSync(pkgPath)) {
    continue;
  }
  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
  versionMap[pkg.name] = pkg.version;
}

const trackedPkgs = [
  "radix-ui",
  "class-variance-authority",
  "lucide-react",
  "motion",
  "input-otp",
  "sonner",
  "next-themes",
  "ai",
];

const importPatterns = {
  ai: /from\s+["']ai["']/,
  "class-variance-authority": /from\s+["']class-variance-authority["']/,
  "input-otp": /from\s+["']input-otp["']/,
  "lucide-react": /from\s+["']lucide-react["']/,
  motion: /from\s+["']motion\/react["']|from\s+["']motion["']/,
  "next-themes": /from\s+["']next-themes["']/,
  "radix-ui": /from\s+["']radix-ui["']|from\s+["']@radix-ui\//,
  sonner: /from\s+["']sonner["']/,
};

function resolveVersion(pkg) {
  const v = versionMap[pkg];
  if (!v) {
    return null;
  }
  if (v.startsWith("workspace:")) {
    return null;
  }
  return /^[\^~=]/.test(v) ? v : "^" + v;
}

const data = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
let fixed = 0;
const log = [];

for (const c of data.components) {
  const srcPath = path.join(registryDir, `${c.name}.tsx`);
  if (!fs.existsSync(srcPath)) {
    continue;
  }
  const src = fs.readFileSync(srcPath, "utf8");

  const normalized = new Map();
  for (const d of c.dependencies || []) {
    if (typeof d !== "string") {
      continue;
    }
    if (d.includes("@") && !d.startsWith("@")) {
      const parts = d.split("@");
      const hasVersion =
        parts.length > 1 &&
        parts[parts.length - 1].length > 0 &&
        /^[\^~=0-9]/.test(parts[parts.length - 1]);
      if (hasVersion) {
        normalized.set(
          d.split("@")[0] + (d.startsWith("@") ? "@" + d.split("@")[1] : ""),
          d
        );
        continue;
      }
    }
    if (d.startsWith("@")) {
      const atIdx = d.indexOf("@", 1);
      if (atIdx > 0) {
        normalized.set(d.slice(0, atIdx), d);
        continue;
      }
    } else if (d.includes("@")) {
      normalized.set(d.split("@")[0], d);
      continue;
    }

    const v = resolveVersion(d);
    normalized.set(d, v ? `${d}@${v}` : d);
  }

  const declaredNames = new Set([...normalized.keys()]);
  for (const pkg of trackedPkgs) {
    if (importPatterns[pkg].test(src) && !declaredNames.has(pkg)) {
      const v = resolveVersion(pkg);
      if (v) {
        normalized.set(pkg, `${pkg}@${v}`);
        declaredNames.add(pkg);
      }
    }
  }

  const newDeps = [...normalized.values()].sort();
  const oldDeps = JSON.stringify(c.dependencies || []);
  const newDepsStr = JSON.stringify(newDeps);
  if (oldDeps !== newDepsStr) {
    c.dependencies = newDeps;
    fixed++;
    log.push(`  ${c.name}: ${oldDeps} -> ${newDepsStr}`);
  }
}

function fmt(v, depth = 0) {
  const pad = "  ".repeat(depth);
  const padIn = "  ".repeat(depth + 1);
  if (v === null || typeof v !== "object") {
    return JSON.stringify(v);
  }
  if (Array.isArray(v)) {
    if (v.length === 0) {
      return "[]";
    }
    const items = v.map((x) => fmt(x, depth + 1));
    const single = "[" + items.join(", ") + "]";
    if (
      v.every((x) => x === null || typeof x !== "object") &&
      single.length <= 80
    ) {
      return single;
    }
    return "[\n" + items.map((x) => padIn + x).join(",\n") + "\n" + pad + "]";
  }
  const keys = Object.keys(v);
  if (keys.length === 0) {
    return "{}";
  }
  return (
    "{\n" +
    keys
      .map((k) => padIn + JSON.stringify(k) + ": " + fmt(v[k], depth + 1))
      .join(",\n") +
    "\n" +
    pad +
    "}"
  );
}

fs.writeFileSync(MANIFEST, fmt(data) + "\n", "utf8");
console.log(`Updated ${fixed} component(s):`);
log.slice(0, 10).forEach((l) => console.log(l));
if (log.length > 10) {
  console.log(`  ... and ${log.length - 10} more`);
}
