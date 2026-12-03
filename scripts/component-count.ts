import fs from "node:fs";

const webManifest = JSON.parse(
  fs.readFileSync("apps/frakment.json", "utf8")
) as { components: unknown[] };

console.log(`Frakment registry: ${webManifest.components.length} entries`);
