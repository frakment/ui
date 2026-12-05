import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

import chalk from "chalk";
import { execa } from "execa";
import ora from "ora";
import prompts from "prompts";
import type { Bundle } from "sigstore";
import type {
  DependencyInstallPlan,
  ProjectDependencies,
  RegistryDependencySource,
} from "../utils/dependencies.ts";
import {
  getInstalledDependencyVersion,
  resolveDependencyInstallPlan,
  resolveDependencyRequirements,
} from "../utils/dependencies.ts";
import { detectPackageManager, findProjectRoot } from "../utils/detect.ts";
import { logger } from "../utils/logger.ts";
import {
  assertSecureRegistryUrl,
  fetchRegistryResponse,
  readLimitedResponse,
} from "../utils/registry-http.ts";
import {
  resolveSafePath as assertSafePath,
  writeFileWithinProject,
} from "../utils/safe-path.ts";

export { assertSafePath };

const componentNamePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const dependencyPattern =
  /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*(?:@[0-9A-Za-z*~^<>=|.+_-]+)?$/u;
const maxRegistryPayloadBytes = 10 * 1024 * 1024;
const maxRegistryManifestBytes = 1024 * 1024;
const maxTotalRegistryPayloadBytes = 50 * 1024 * 1024;
const maxTotalInstallBytes = 50 * 1024 * 1024;
const maxRegistryComponents = 512;
const maxRegistryGraphDepth = 64;
const maxRegistryFiles = 4096;
const maxRegistryGraphDurationMs = 5 * 60 * 1000;
const defaultWebRegistry = "https://www.arrafi.dev/frakment/r";
const cliPackage: unknown = createRequire(import.meta.url)(
  "../../package.json"
);
if (
  typeof cliPackage !== "object" ||
  cliPackage === null ||
  !("version" in cliPackage) ||
  typeof cliPackage.version !== "string"
) {
  throw new Error("CLI package version is unavailable");
}
const registryReleaseUrl = `https://github.com/frakment/ui/releases/download/${encodeURIComponent(`frakment@${cliPackage.version}`)}`;
const registryManifestUrl = `${registryReleaseUrl}/manifest.json`;
const registrySignatureUrl = `${registryReleaseUrl}/manifest.sigstore.json`;
const registrySignerIdentity =
  "^https://github\\.com/frakment/ui/\\.github/workflows/registry-sign\\.yml@refs/heads/main$";
const sigstoreIssuer = "https://token.actions.githubusercontent.com";

const defaultAliases = {
  components: "@/components",
  ui: "@/components/ui",
  utils: "@/lib/utils",
};

interface AliasesInput {
  components?: string;
  ui?: string;
  utils?: string;
}

interface ResolvedAliases {
  components: string;
  ui: string;
  utils: string;
}

interface RegistryFile {
  content: string;
  encoding?: "base64";
  path: string;
}

interface RegistryPayload {
  dependencies?: string[];
  files: RegistryFile[];
  integrity: string;
  name: string;
  registryDependencies?: string[];
}

interface SignedRegistryManifest {
  files: Record<string, string>;
  version: 1;
}

interface RegistryConfig {
  aliases?: AliasesInput;
  registries?: {
    web?: string;
  };
  registry?: string;
  registryTrust?: RegistryTrustPolicy;
  tailwind?: {
    css?: string;
  };
}

export interface RegistryTrustPolicy {
  certificateIdentityURI: string;
  certificateIssuer: string;
}

interface RegistryManifestSource extends RegistryTrustPolicy {
  manifestUrl: string;
  signatureUrl: string;
}

interface AddOptions {
  allowUntrustedRegistry?: boolean;
  dryRun?: boolean;
  overwrite?: boolean;
  registry?: string;
  skipDependencies?: boolean;
}

interface Spinner {
  fail: (message: string) => void;
  succeed: (message: string) => void;
  text: string;
}

interface RegistryDownloadBudget {
  bytes: number;
}

export interface RegistryGraphProgress {
  componentCount: number;
  depth: number;
  durationMs: number;
  fileCount: number;
}

interface WrittenFile {
  path: string;
  previousContent: Buffer | null;
}

export function getRegistryGraphLimitError({
  componentCount,
  depth,
  durationMs,
  fileCount,
}: RegistryGraphProgress): string | undefined {
  if (componentCount > maxRegistryComponents) {
    return `Registry dependency graph exceeds ${maxRegistryComponents} components`;
  }
  if (depth > maxRegistryGraphDepth) {
    return `Registry dependency graph exceeds depth ${maxRegistryGraphDepth}`;
  }
  if (fileCount > maxRegistryFiles) {
    return `Registry dependency graph exceeds ${maxRegistryFiles} files`;
  }
  if (durationMs >= maxRegistryGraphDurationMs) {
    return `Registry dependency graph exceeded ${maxRegistryGraphDurationMs} ms`;
  }
}

const normalizeAliases = (input: unknown): ResolvedAliases => {
  const aliases = isRecord(input) ? input : {};
  const components = aliases.components ?? defaultAliases.components;
  const ui = aliases.ui ?? `${components}/ui`;
  const utils = aliases.utils ?? defaultAliases.utils;
  return {
    components: String(components),
    ui: String(ui),
    utils: String(utils),
  };
};

export const rewriteImports = (content: string, aliases: unknown): string => {
  const a = normalizeAliases(aliases);
  let out = content;
  out = out.replaceAll("@/components/ui/", `${a.ui}/`);
  out = out.replaceAll("@/components/", `${a.components}/`);
  out = out.replace(/@\/lib\/utils\b/g, a.utils);
  return out;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const canonicalize = (value: unknown): string => {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalize).join(",")}]`;
  }
  if (isRecord(value)) {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalize(value[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
};

const createIntegrity = (payload: unknown): string =>
  `sha256:${createHash("sha256")
    .update(canonicalize(payload), "utf8")
    .digest("hex")}`;

async function fetchRegistryBytes(
  url: string,
  maxBytes: number
): Promise<Buffer> {
  const response = await fetchRegistryResponse(
    url,
    AbortSignal.timeout(10_000)
  );
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`HTTP ${response.status} from ${url}`);
  }
  return readLimitedResponse(response, maxBytes, url);
}

const officialRegistryManifestSource: RegistryManifestSource = {
  certificateIdentityURI: registrySignerIdentity,
  certificateIssuer: sigstoreIssuer,
  manifestUrl: registryManifestUrl,
  signatureUrl: registrySignatureUrl,
};

const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");

export async function fetchSignedRegistryManifest(
  source: RegistryManifestSource = officialRegistryManifestSource
): Promise<SignedRegistryManifest> {
  const [manifestBytes, signatureBytes] = await Promise.all([
    fetchRegistryBytes(source.manifestUrl, maxRegistryManifestBytes),
    fetchRegistryBytes(source.signatureUrl, maxRegistryManifestBytes),
  ]);
  const manifest: unknown = JSON.parse(manifestBytes.toString("utf8"));
  const signature = JSON.parse(signatureBytes.toString("utf8")) as Bundle;
  const sigstore = await import("sigstore");

  await sigstore.verify(signature, manifestBytes, {
    certificateIdentityURI: source.certificateIdentityURI,
    certificateIssuer: source.certificateIssuer,
  });

  if (
    !isRecord(manifest) ||
    manifest.version !== 1 ||
    !isRecord(manifest.files)
  ) {
    throw new Error("Signed registry manifest has an invalid format");
  }

  const files: Record<string, string> = {};
  for (const [name, digest] of Object.entries(manifest.files)) {
    if (
      !/^(?:index|[a-z0-9]+(?:-[a-z0-9]+)*)\.json$/u.test(name) ||
      typeof digest !== "string" ||
      !/^sha256:[a-f0-9]{64}$/u.test(digest)
    ) {
      throw new Error("Signed registry manifest has an invalid file entry");
    }
    files[name] = digest;
  }

  return { files, version: 1 };
}

export function verifySignedRegistryFile(
  name: string,
  raw: string | Uint8Array,
  manifest: SignedRegistryManifest
): void {
  const expectedDigest = manifest.files[name];
  const actualDigest = `sha256:${createHash("sha256")
    .update(typeof raw === "string" ? Buffer.from(raw, "utf8") : raw)
    .digest("hex")}`;
  if (!expectedDigest || expectedDigest !== actualDigest) {
    throw new Error(`Registry file ${name} does not match the signed manifest`);
  }
}

export const isOfficialRegistryUrl = (url: string): boolean =>
  url === defaultWebRegistry;

export function resolveRegistryTrustPolicy(
  value: unknown
): RegistryTrustPolicy | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!isRecord(value)) {
    throw new Error(
      "registryTrust must specify a Sigstore identity and issuer"
    );
  }

  const certificateIdentityURI = value.certificateIdentityURI;
  const certificateIssuer = value.certificateIssuer;
  if (
    typeof certificateIdentityURI !== "string" ||
    typeof certificateIssuer !== "string"
  ) {
    throw new Error(
      "registryTrust must specify a Sigstore identity and issuer"
    );
  }

  for (const trustedUrl of [certificateIdentityURI, certificateIssuer]) {
    const url = new URL(trustedUrl);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    ) {
      throw new Error("registryTrust identity and issuer must be HTTPS URLs");
    }
  }

  return { certificateIdentityURI, certificateIssuer };
}

export function customRegistryManifestSource(
  registryUrl: string,
  trust: RegistryTrustPolicy
): RegistryManifestSource {
  return {
    certificateIdentityURI: `^${escapeRegex(trust.certificateIdentityURI)}$`,
    certificateIssuer: trust.certificateIssuer,
    manifestUrl: `${registryUrl}/manifest.json`,
    signatureUrl: `${registryUrl}/manifest.sigstore.json`,
  };
}

function assertComponentName(name: unknown): asserts name is string {
  if (typeof name !== "string" || !componentNamePattern.test(name)) {
    throw new Error(`Invalid component name: ${String(name)}`);
  }
}

function assertDependency(dependency: unknown): asserts dependency is string {
  if (typeof dependency !== "string" || !dependencyPattern.test(dependency)) {
    throw new Error(
      `Invalid dependency in registry payload: ${String(dependency)}`
    );
  }
}

const isBase64 = (value: string): boolean =>
  /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/u.test(
    value
  );

export const validateRegistryPayload = (
  payload: unknown,
  expectedName: string
): RegistryPayload => {
  if (!isRecord(payload) || payload.name !== expectedName) {
    throw new Error("Registry payload has an unexpected component name");
  }
  if (
    typeof payload.integrity !== "string" ||
    !/^sha256:[a-f0-9]{64}$/u.test(payload.integrity)
  ) {
    throw new Error("Registry payload has invalid integrity metadata");
  }
  if (!Array.isArray(payload.files) || payload.files.length === 0) {
    throw new Error("Registry payload must include at least one file");
  }
  if (payload.files.length > 100) {
    throw new Error("Registry payload has too many files");
  }

  for (const file of payload.files) {
    if (!isRecord(file) || typeof file.path !== "string") {
      throw new Error("Registry payload contains an invalid file");
    }
    if (typeof file.content !== "string") {
      throw new Error(`Registry file ${file.path} has invalid content`);
    }
    if (file.encoding !== undefined && file.encoding !== "base64") {
      throw new Error(`Registry file ${file.path} has an unsupported encoding`);
    }
    if (file.encoding === "base64" && !isBase64(file.content)) {
      throw new Error(`Registry file ${file.path} has invalid base64 content`);
    }
  }

  if (
    !(
      Array.isArray(payload.dependencies ?? []) &&
      Array.isArray(payload.registryDependencies ?? [])
    )
  ) {
    throw new Error("Registry payload has invalid dependency lists");
  }
  const dependencies = Array.isArray(payload.dependencies)
    ? payload.dependencies
    : [];
  const registryDependencies = Array.isArray(payload.registryDependencies)
    ? payload.registryDependencies
    : [];
  if (
    dependencies.length > maxRegistryComponents ||
    registryDependencies.length > maxRegistryComponents
  ) {
    throw new Error("Registry payload has too many dependencies");
  }
  for (const dependency of dependencies) {
    assertDependency(dependency);
  }
  for (const dependency of registryDependencies) {
    assertComponentName(dependency);
  }

  const { integrity, ...unsignedPayload } = payload;
  if (integrity !== createIntegrity(unsignedPayload)) {
    throw new Error("Registry payload integrity check failed");
  }

  return payload as unknown as RegistryPayload;
};

export function getTotalInstalledBytes(
  payloads: Iterable<{ files: RegistryFile[] }>,
  maxBytes = maxTotalInstallBytes
): number {
  let totalBytes = 0;
  for (const payload of payloads) {
    for (const file of payload.files) {
      const fileBytes =
        file.encoding === "base64"
          ? Buffer.from(file.content, "base64").byteLength
          : Buffer.byteLength(file.content, "utf8");
      if (fileBytes > maxBytes - totalBytes) {
        throw new Error(`Total installed file size exceeds ${maxBytes} bytes`);
      }
      totalBytes += fileBytes;
    }
  }
  return totalBytes;
}

const getRegistryUrl = (value: string): string => {
  const url = assertSecureRegistryUrl(value);
  if (url.username || url.password || url.search || url.hash) {
    throw new Error(
      "Registry URL must not include credentials, a query, or a fragment"
    );
  }
  return url.href.replace(/\/$/u, "");
};

export function resolveRegistryUrl(
  config: unknown,
  options: { registry?: string } = {}
): string {
  const configRecord = isRecord(config) ? config : {};
  const registries = isRecord(configRecord.registries)
    ? configRecord.registries
    : {};
  const registry =
    typeof configRecord.registry === "string"
      ? configRecord.registry
      : undefined;
  const web = typeof registries.web === "string" ? registries.web : undefined;
  const configured = registry ?? web ?? defaultWebRegistry;

  return getRegistryUrl(options.registry ?? configured);
}

async function fetchComponent(
  name: string,
  registryUrl: string,
  spinner: Spinner,
  manifest: SignedRegistryManifest | undefined,
  downloadBudget: RegistryDownloadBudget,
  graphSignal: AbortSignal
): Promise<RegistryPayload> {
  try {
    const url = `${registryUrl}/${name}.json`;
    const maxBytes = Math.min(
      maxRegistryPayloadBytes,
      maxTotalRegistryPayloadBytes - downloadBudget.bytes
    );
    if (maxBytes <= 0) {
      throw new Error("Total registry download size exceeds the allowed limit");
    }
    const res = await fetchRegistryResponse(
      url,
      AbortSignal.any([graphSignal, AbortSignal.timeout(30_000)])
    );
    if (!res.ok) {
      await res.body?.cancel();
      throw new Error(`HTTP ${res.status}`);
    }
    const raw = await readLimitedResponse(res, maxBytes, url);
    downloadBudget.bytes += raw.byteLength;
    if (manifest) {
      verifySignedRegistryFile(`${name}.json`, raw, manifest);
    }
    const payload = validateRegistryPayload(
      JSON.parse(raw.toString("utf8")),
      name
    );
    spinner.text = `Fetching ${name}...`;
    return payload;
  } catch (error) {
    spinner.fail(
      graphSignal.aborted
        ? `Registry dependency graph exceeded ${maxRegistryGraphDurationMs} ms`
        : `Registry fetch failed for ${name}: ${error instanceof Error ? error.message : "unknown error"}`
    );
    process.exit(1);
  }
}

async function writeFileSafely(
  file: RegistryFile,
  cwd: string,
  options: AddOptions,
  aliases: unknown
): Promise<WrittenFile | null> {
  const targetPath = await assertSafePath(cwd, file.path);
  let overwrite = options.overwrite === true;
  if (existsSync(targetPath) && !overwrite) {
    const { overwrite: shouldOverwrite } = await prompts({
      initial: false,
      message: `${file.path} already exists. Overwrite?`,
      name: "overwrite",
      type: "confirm",
    });
    if (shouldOverwrite === undefined || !shouldOverwrite) {
      logger.info(`Skipped ${file.path}.`);
      return null;
    }
    overwrite = true;
  }
  const previousContent = existsSync(targetPath)
    ? await readFile(targetPath)
    : null;
  const output =
    file.encoding === "base64"
      ? Buffer.from(file.content, "base64")
      : rewriteImports(file.content, aliases).replaceAll("\r\n", "\n");
  await writeFileWithinProject(cwd, file.path, output, overwrite);
  return { path: file.path, previousContent };
}

export async function rollbackWrittenFiles(
  cwd: string,
  originals: Map<string, Buffer | null>
): Promise<void> {
  const failures: string[] = [];
  for (const [filePath, previousContent] of [...originals].reverse()) {
    try {
      if (previousContent === null) {
        await rm(await assertSafePath(cwd, filePath), { force: true });
      } else {
        await writeFileWithinProject(cwd, filePath, previousContent, true);
      }
    } catch (error) {
      failures.push(
        `${filePath}: ${error instanceof Error ? error.message : "unknown error"}`
      );
    }
  }
  if (failures.length > 0) {
    throw new Error(
      `Could not fully roll back component files: ${failures.join("; ")}`
    );
  }
}

export async function add(
  componentNamesInput: string[] | string,
  options: AddOptions = {}
) {
  const componentNames = Array.isArray(componentNamesInput)
    ? [...new Set(componentNamesInput)]
    : [componentNamesInput];
  if (componentNames.length === 0) {
    logger.error(
      `${chalk.red("Error:")} At least one component name is required.`
    );
    process.exit(1);
  }
  if (componentNames.length > maxRegistryComponents) {
    logger.error(
      `${chalk.red("Error:")} At most ${maxRegistryComponents} components can be installed at once.`
    );
    process.exit(1);
  }
  let cwd: string;
  const preflight = ora("Preflight checks").start();
  try {
    cwd = findProjectRoot(process.cwd());
    preflight.succeed("Preflight checks. Found project root.");
  } catch (error) {
    preflight.fail(error instanceof Error ? error.message : "Unknown error");
    process.exit(1);
  }
  const configPath = path.join(cwd, "components.json");
  if (!existsSync(configPath)) {
    logger.error(`${chalk.red("Error:")} components.json not found.`);
    logger.info("Run `frakment init` first.");
    process.exit(1);
  }

  let config: RegistryConfig;
  let registryUrl: string;
  let registryTrust: RegistryTrustPolicy | undefined;
  try {
    for (const name of componentNames) {
      assertComponentName(name);
    }
    const configRaw = await readFile(configPath, "utf-8");
    config = JSON.parse(configRaw.replace(/^\uFEFF/u, "")) as RegistryConfig;
    registryUrl = resolveRegistryUrl(config, options);
    registryTrust = resolveRegistryTrustPolicy(config.registryTrust);
    if (registryTrust && isOfficialRegistryUrl(registryUrl)) {
      throw new Error("registryTrust is only supported for custom registries");
    }
  } catch (error) {
    logger.error(
      error instanceof Error ? error.message : "Invalid configuration."
    );
    process.exit(1);
  }

  const registryHostname = new URL(registryUrl).host;
  const isOfficialRegistry = isOfficialRegistryUrl(registryUrl);
  if (
    !(
      isOfficialRegistry ||
      registryTrust ||
      options.allowUntrustedRegistry ||
      options.dryRun
    )
  ) {
    logger.error(
      `Registry ${registryHostname} has no configured signature trust. Add registryTrust to components.json or pass --allow-untrusted-registry to accept unsigned source.`
    );
    process.exit(1);
  }

  const registrySpinner = ora("Checking registry").start();
  let signedManifest: SignedRegistryManifest | undefined;
  if (isOfficialRegistry) {
    try {
      signedManifest = await fetchSignedRegistryManifest();
      logger.info(
        `Registry ${registryHostname}: Frakment Sigstore signature verified.`
      );
    } catch (error) {
      registrySpinner.fail(
        `Registry signature verification failed: ${error instanceof Error ? error.message : "unknown error"}`
      );
      process.exit(1);
    }
  } else if (registryTrust) {
    try {
      signedManifest = await fetchSignedRegistryManifest(
        customRegistryManifestSource(registryUrl, registryTrust)
      );
      logger.info(
        `Registry ${registryHostname}: Sigstore signature verified for ${registryTrust.certificateIdentityURI}.`
      );
    } catch (error) {
      registrySpinner.fail(
        `Custom registry signature verification failed: ${error instanceof Error ? error.message : "unknown error"}`
      );
      process.exit(1);
    }
  } else {
    logger.warn(
      `Registry ${registryHostname}: signature not verified; downloaded source is untrusted.`
    );
    if (options.allowUntrustedRegistry) {
      logger.warn(
        "The untrusted registry was explicitly allowed; its files may be written to this project."
      );
    }
  }
  const roots = new Set(componentNames);
  const queue = [...roots];
  const queued = new Set(queue);
  const depths = new Map(queue.map((name) => [name, 0]));
  const fetched = new Map<string, RegistryPayload>();
  const dependencySources: RegistryDependencySource[] = [];
  const downloadBudget: RegistryDownloadBudget = { bytes: 0 };
  const graphSignal = AbortSignal.timeout(maxRegistryGraphDurationMs);
  const graphStartedAt = Date.now();
  let totalFiles = 0;

  while (queue.length) {
    if (graphSignal.aborted) {
      registrySpinner.fail(
        `Registry dependency graph exceeded ${maxRegistryGraphDurationMs} ms`
      );
      process.exit(1);
    }
    const name = queue.shift();
    if (!name) {
      continue;
    }
    if (fetched.has(name)) {
      continue;
    }
    const depth = depths.get(name) ?? 0;
    const graphLimitError = getRegistryGraphLimitError({
      componentCount: fetched.size + 1,
      depth,
      durationMs: Date.now() - graphStartedAt,
      fileCount: totalFiles,
    });
    if (graphLimitError) {
      registrySpinner.fail(graphLimitError);
      process.exit(1);
    }
    const payload = await fetchComponent(
      name,
      registryUrl,
      registrySpinner,
      signedManifest,
      downloadBudget,
      graphSignal
    );
    const payloadLimitError = getRegistryGraphLimitError({
      componentCount: fetched.size + 1,
      depth,
      durationMs: Date.now() - graphStartedAt,
      fileCount: totalFiles + payload.files.length,
    });
    if (payloadLimitError) {
      registrySpinner.fail(payloadLimitError);
      process.exit(1);
    }
    totalFiles += payload.files.length;
    fetched.set(name, payload);
    for (const d of payload.dependencies ?? []) {
      dependencySources.push({ component: name, specification: d });
    }
    for (const d of payload.registryDependencies ?? []) {
      if (!queued.has(d)) {
        queue.push(d);
        queued.add(d);
        depths.set(d, depth + 1);
      }
    }
  }

  try {
    getTotalInstalledBytes(fetched.values());
  } catch (error) {
    registrySpinner.fail(
      error instanceof Error ? error.message : "Invalid total install size"
    );
    process.exit(1);
  }

  let dependencyPlan: DependencyInstallPlan;
  try {
    const pkgPath = path.join(cwd, "package.json");
    const pkgRaw = await readFile(pkgPath, "utf-8");
    const projectDependencies = JSON.parse(
      pkgRaw.replace(/^\uFEFF/u, "")
    ) as ProjectDependencies;
    const requirements = resolveDependencyRequirements(dependencySources);
    const installedVersions = new Map(
      requirements.map(({ name }) => [
        name,
        getInstalledDependencyVersion(cwd, name),
      ])
    );
    dependencyPlan = resolveDependencyInstallPlan(
      requirements,
      projectDependencies,
      installedVersions
    );
  } catch (error) {
    registrySpinner.fail(
      error instanceof Error ? error.message : "Could not resolve dependencies"
    );
    process.exit(1);
  }

  registrySpinner.succeed("Checking registry.");
  const aliases = normalizeAliases(config.aliases);
  const isSrcLayout = config.tailwind?.css?.startsWith("src/") ?? false;
  const resolveTargetPath = (p: string): string => {
    if (!isSrcLayout) {
      return p;
    }
    if (p.startsWith("public/")) {
      return p;
    }
    return `src/${p}`;
  };

  const order = [...fetched.keys()].filter((n) => !roots.has(n));
  order.push(...roots);
  const writtenFiles = new Map<string, Buffer | null>();

  if (options.dryRun) {
    for (const name of order) {
      for (const file of fetched.get(name)?.files ?? []) {
        const targetPath = resolveTargetPath(file.path);
        await assertSafePath(cwd, targetPath);
        logger.log(`Would create ${targetPath}.`);
      }
    }
    for (const dependency of dependencyPlan.packagesToAdd) {
      logger.log(`Would add and install ${dependency}.`);
    }
    for (const packageName of dependencyPlan.packagesToInstall) {
      if (
        !dependencyPlan.packagesToAdd.some((dependency) =>
          dependency.startsWith(`${packageName}@`)
        )
      ) {
        logger.log(`Would install declared dependency ${packageName}.`);
      }
    }
    logger.success("Dry run complete. No files or dependencies were changed.");
    logger.break();
    return;
  }

  for (const name of order) {
    for (const file of fetched.get(name)?.files ?? []) {
      const targetFile = { ...file, path: resolveTargetPath(file.path) };
      const result = await writeFileSafely(targetFile, cwd, options, aliases);
      if (result && !writtenFiles.has(result.path)) {
        writtenFiles.set(result.path, result.previousContent);
      }
    }
  }

  if (writtenFiles.size > 0) {
    logger.success(
      `Created ${writtenFiles.size} file${writtenFiles.size === 1 ? "" : "s"}:`
    );
    for (const p of writtenFiles.keys()) {
      logger.log(`  - ${p}`);
    }
  }
  if (dependencyPlan.packagesToInstall.length > 0) {
    if (options.skipDependencies) {
      logger.info(
        `Skipped ${dependencyPlan.packagesToInstall.length} dependency installation(s).`
      );
      logger.break();
      return;
    }
    const s = ora("Installing dependencies").start();
    const pm = detectPackageManager(cwd);
    const packageArgs = dependencyPlan.packagesToAdd;
    const args =
      pm === "npm" || packageArgs.length === 0
        ? ["install", ...packageArgs]
        : ["add", ...packageArgs];
    try {
      await execa(pm, args, { cwd, stdio: "ignore" });
      s.succeed(
        `Installed ${dependencyPlan.packagesToInstall.length} package(s).`
      );
    } catch (error) {
      s.fail("Failed to install dependencies.");
      logger.warn(error instanceof Error ? error.message : "Unknown error");
      try {
        await rollbackWrittenFiles(cwd, writtenFiles);
        logger.info(
          `Rolled back ${writtenFiles.size} component file${writtenFiles.size === 1 ? "" : "s"}.`
        );
      } catch (rollbackError) {
        logger.error(
          rollbackError instanceof Error
            ? rollbackError.message
            : "Could not fully roll back component files."
        );
      }
      process.exitCode = 1;
    }
  }

  logger.break();
}
