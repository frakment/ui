import { createHash } from "node:crypto";
import { createRequire } from "node:module";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  customRegistryManifestSource,
  fetchSignedRegistryManifest,
  resolveRegistryTrustPolicy,
  verifySignedRegistryFile,
} from "../../src/commands/add.ts";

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
const manifestUrl = `${registryReleaseUrl}/manifest.json`;
const signatureUrl = `${registryReleaseUrl}/manifest.sigstore.json`;
const signerIdentity =
  "^https://github\\.com/frakment/ui/\\.github/workflows/registry-sign\\.yml@refs/heads/main$";

vi.mock("sigstore", () => ({
  verify: vi.fn().mockResolvedValue(undefined),
}));

describe("official registry signature verification", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it("verifies the manifest against the pinned GitHub Actions identity", async () => {
    const manifestRaw = JSON.stringify(
      {
        files: {
          "button.json": `sha256:${"a".repeat(64)}`,
          "index.json": `sha256:${"b".repeat(64)}`,
        },
        version: 1,
      },
      null,
      2
    );
    const signature = { verificationMaterial: {}, content: {} };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === manifestUrl) {
          return new Response(manifestRaw);
        }
        if (url === signatureUrl) {
          return Response.json(signature);
        }
        throw new Error(`Unexpected registry URL: ${url}`);
      })
    );

    const { fetchSignedRegistryManifest } = await import(
      "../../src/commands/add.ts"
    );
    const sigstore = await import("sigstore");

    await expect(fetchSignedRegistryManifest()).resolves.toEqual(
      JSON.parse(manifestRaw)
    );
    expect(sigstore.verify).toHaveBeenCalledWith(
      signature,
      Buffer.from(manifestRaw, "utf8"),
      {
        certificateIdentityURI: signerIdentity,
        certificateIssuer: "https://token.actions.githubusercontent.com",
      }
    );
  });

  it("rejects a manifest with an invalid file digest", async () => {
    const manifestRaw = JSON.stringify({
      files: { "button.json": "sha256:not-a-digest" },
      version: 1,
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === manifestUrl) {
          return new Response(manifestRaw);
        }
        if (url === signatureUrl) {
          return Response.json({ verificationMaterial: {}, content: {} });
        }
        throw new Error(`Unexpected registry URL: ${url}`);
      })
    );
    const { fetchSignedRegistryManifest } = await import(
      "../../src/commands/add.ts"
    );

    await expect(fetchSignedRegistryManifest()).rejects.toThrow(
      "invalid file entry"
    );
  });

  it("rejects registry bytes that differ from their signed digest", () => {
    const raw = '{"components":[]}';
    const manifest = {
      files: {
        "index.json": `sha256:${createHash("sha256").update(raw).digest("hex")}`,
      },
      version: 1 as const,
    };

    expect(() =>
      verifySignedRegistryFile("index.json", raw, manifest)
    ).not.toThrow();
    expect(() =>
      verifySignedRegistryFile("index.json", `${raw} `, manifest)
    ).toThrow("does not match the signed manifest");
  });

  it("verifies custom registry manifests against an exact configured identity", async () => {
    const trust = resolveRegistryTrustPolicy({
      certificateIdentityURI:
        "https://github.com/acme/registry/.github/workflows/sign.yml@refs/heads/main",
      certificateIssuer: "https://token.actions.githubusercontent.com",
    });
    if (!trust) {
      throw new Error("Expected a custom registry trust policy");
    }

    const source = customRegistryManifestSource(
      "https://registry.example/r",
      trust
    );
    const manifestRaw = JSON.stringify({
      files: { "index.json": `sha256:${"b".repeat(64)}` },
      version: 1,
    });
    const signature = { verificationMaterial: {}, content: {} };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === source.manifestUrl) {
          return new Response(manifestRaw);
        }
        if (url === source.signatureUrl) {
          return Response.json(signature);
        }
        throw new Error(`Unexpected registry URL: ${url}`);
      })
    );

    await expect(fetchSignedRegistryManifest(source)).resolves.toEqual(
      JSON.parse(manifestRaw)
    );
    const sigstore = await import("sigstore");
    expect(sigstore.verify).toHaveBeenCalledWith(
      signature,
      Buffer.from(manifestRaw, "utf8"),
      {
        certificateIdentityURI:
          "^https://github\\.com/acme/registry/\\.github/workflows/sign\\.yml@refs/heads/main$",
        certificateIssuer: "https://token.actions.githubusercontent.com",
      }
    );
  });
});
