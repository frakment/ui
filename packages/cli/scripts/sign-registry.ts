import { sign } from "sigstore";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const manifestPath = path.resolve(
  scriptDir,
  "../../../apps/public/r/manifest.json"
);
const signaturePath = path.resolve(
  scriptDir,
  "../../../apps/public/r/manifest.sigstore.json"
);

const manifest = await fs.readFile(manifestPath);
const bundle = await sign(manifest);
await fs.writeFile(signaturePath, JSON.stringify(bundle, null, 2));
