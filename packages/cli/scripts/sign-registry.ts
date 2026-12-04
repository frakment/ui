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
const skillsManifestPath = path.resolve(
  scriptDir,
  "../../../apps/public/skills/manifest.json"
);
const skillsSignaturePath = path.resolve(
  scriptDir,
  "../../../apps/public/skills/manifest.sigstore.json"
);

async function signManifest(sourcePath: string, signaturePath: string) {
  const manifest = await fs.readFile(sourcePath);
  const bundle = await sign(manifest);
  await fs.writeFile(signaturePath, JSON.stringify(bundle, null, 2));
}

await Promise.all([
  signManifest(manifestPath, signaturePath),
  signManifest(skillsManifestPath, skillsSignaturePath),
]);
