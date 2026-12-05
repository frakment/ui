import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  assertSafePath,
  getRegistryGraphLimitError,
  getTotalInstalledBytes,
  resolveRegistryTrustPolicy,
  resolveRegistryUrl,
  rewriteImports,
  rollbackWrittenFiles,
  validateRegistryPayload,
} from "../../src/commands/add.ts";
import { isRegistryIndex } from "../../src/commands/list.ts";
import {
  getDependencyName,
  getInstalledDependencyVersion,
  intersectSemverRanges,
  resolveDependencyInstallPlan,
  resolveDependencyRequirements,
} from "../../src/utils/dependencies.ts";
import { detectPackageManager } from "../../src/utils/detect.ts";
import {
  fetchRegistryResponse,
  readLimitedResponse,
} from "../../src/utils/registry-http.ts";

const unsignedPayload = {
  dependencies: ["@frakment/react@^0.0.3", "motion@^14.10.0"],
  files: [
    {
      content: "export {};\n",
      path: "components/ui/example.tsx",
    },
  ],
  name: "example",
  registryDependencies: ["button"],
};

const payload = {
  ...unsignedPayload,
  integrity:
    "sha256:d75c2cab99c7b025d584adc04eb9b2eb86794f1a51df578f94c74c0eef22634d",
};

describe("registry payload validation", () => {
  it("accepts a valid component payload", () => {
    expect(validateRegistryPayload(payload, "example")).toEqual(payload);
  });

  it("rejects a component name mismatch", () => {
    expect(() => validateRegistryPayload(payload, "button")).toThrow(
      "unexpected component name"
    );
  });

  it("rejects invalid dependency specifications", () => {
    expect(() =>
      validateRegistryPayload(
        { ...payload, dependencies: ["file:../malicious-package"] },
        "example"
      )
    ).toThrow(/invalid dependency/i);
  });

  it("rejects malformed files and registry dependencies", () => {
    expect(() =>
      validateRegistryPayload(
        {
          ...payload,
          files: [{ content: "x", encoding: "hex", path: "file.ts" }],
        },
        "example"
      )
    ).toThrow("unsupported encoding");
    expect(() =>
      validateRegistryPayload(
        { ...payload, registryDependencies: ["../button"] },
        "example"
      )
    ).toThrow("Invalid component name");
  });

  it("rejects content that does not match the integrity hash", () => {
    expect(() =>
      validateRegistryPayload(
        {
          ...payload,
          files: [{ content: "changed", path: "components/ui/example.tsx" }],
        },
        "example"
      )
    ).toThrow("integrity check failed");
  });
});

describe("registry target paths", () => {
  it("accepts paths within the project root", async () => {
    await expect(
      assertSafePath(process.cwd(), "components/ui/button.tsx")
    ).resolves.toContain("components");
  });

  it("rejects parent traversal and absolute paths", async () => {
    await expect(
      assertSafePath(process.cwd(), "../../outside.txt")
    ).rejects.toThrow("Parent traversal rejected");
    await expect(
      assertSafePath(process.cwd(), "C:\\outside.txt")
    ).rejects.toThrow("Absolute path rejected");
  });

  it("rejects symlink parents that resolve outside the project", async () => {
    const projectRoot = mkdtempSync(path.join(os.tmpdir(), "frakment-path-"));
    const outsideRoot = mkdtempSync(
      path.join(os.tmpdir(), "frakment-outside-")
    );

    try {
      symlinkSync(outsideRoot, path.join(projectRoot, "linked"), "junction");
      await expect(
        assertSafePath(projectRoot, "linked/outside.ts")
      ).rejects.toThrow("Symlink escape rejected");
    } finally {
      rmSync(projectRoot, { force: true, recursive: true });
      rmSync(outsideRoot, { force: true, recursive: true });
    }
  });
});

describe("registry graph limits", () => {
  it.each([
    [
      { componentCount: 513, depth: 0, durationMs: 0, fileCount: 1 },
      "Registry dependency graph exceeds 512 components",
    ],
    [
      { componentCount: 1, depth: 65, durationMs: 0, fileCount: 1 },
      "Registry dependency graph exceeds depth 64",
    ],
    [
      { componentCount: 1, depth: 0, durationMs: 0, fileCount: 4097 },
      "Registry dependency graph exceeds 4096 files",
    ],
    [
      { componentCount: 1, depth: 0, durationMs: 300_000, fileCount: 1 },
      "Registry dependency graph exceeded 300000 ms",
    ],
    [
      { componentCount: 512, depth: 64, durationMs: 299_999, fileCount: 4096 },
      undefined,
    ],
  ])("enforces graph resource bounds", (progress, expected) => {
    expect(getRegistryGraphLimitError(progress)).toBe(expected);
  });
});

describe("file rollback", () => {
  it("restores overwritten files and removes newly created files", async () => {
    const projectRoot = mkdtempSync(
      path.join(os.tmpdir(), "frakment-rollback-")
    );
    const existingPath = "components/ui/existing.tsx";
    const createdPath = "components/ui/created.tsx";
    const existingFile = path.join(projectRoot, existingPath);
    const createdFile = path.join(projectRoot, createdPath);

    try {
      mkdirSync(path.dirname(existingFile), { recursive: true });
      writeFileSync(existingFile, "updated content");
      writeFileSync(createdFile, "new content");
      await rollbackWrittenFiles(
        projectRoot,
        new Map([
          [existingPath, Buffer.from("original content")],
          [createdPath, null],
        ])
      );

      expect(readFileSync(existingFile, "utf8")).toBe("original content");
      expect(existsSync(createdFile)).toBe(false);
    } finally {
      rmSync(projectRoot, { force: true, recursive: true });
    }
  });
});

describe("dependency names", () => {
  it("keeps scoped package names intact with or without a version", () => {
    expect(getDependencyName("@scope/package")).toBe("@scope/package");
    expect(getDependencyName("@scope/package@^1.0.0")).toBe("@scope/package");
  });
});

describe("dependency range resolution", () => {
  it("intersects compatible ranges and identifies incompatible ranges", () => {
    const compatible = intersectSemverRanges(["^1.2.0", ">=1.5.0 <2"]);
    expect(compatible).not.toBeNull();
    expect(intersectSemverRanges([">=1.5.0 <2", "^1.2.0"])).toBe(compatible);
    expect(
      resolveDependencyRequirements([
        { component: "alpha", specification: "shared@^1.2.0" },
        { component: "beta", specification: "shared@>=1.5.0 <2" },
      ])
    ).toMatchObject([{ name: "shared", range: compatible }]);
    expect(intersectSemverRanges(["^1.2.0", "^2.0.0"])).toBeNull();
  });

  it("reports all components when dependency ranges conflict", () => {
    expect(() =>
      resolveDependencyRequirements([
        { component: "alpha", specification: "@scope/shared@^1.0.0" },
        { component: "beta", specification: "@scope/shared@^2.0.0" },
      ])
    ).toThrow(
      'Dependency conflict for "@scope/shared": alpha requires @scope/shared@^1.0.0; beta requires @scope/shared@^2.0.0.'
    );
  });

  it("rejects malformed ranges from registry components", () => {
    expect(() =>
      resolveDependencyRequirements([
        { component: "alpha", specification: "shared@not-a-range" },
      ])
    ).toThrow('Component "alpha" declares "shared@not-a-range"');
  });

  it("adds missing dependencies at the intersection of requested ranges", () => {
    const requirements = resolveDependencyRequirements([
      { component: "alpha", specification: "shared@^1.2.0" },
      { component: "beta", specification: "shared@>=1.5.0 <2" },
    ]);

    expect(
      resolveDependencyInstallPlan(requirements, {}, new Map())
    ).toMatchObject({
      packagesToAdd: [`shared@${requirements[0].range}`],
      packagesToInstall: ["shared"],
    });
  });

  it("checks declared and installed dependency versions", () => {
    const [requirement] = resolveDependencyRequirements([
      { component: "alpha", specification: "shared@^1.2.0" },
    ]);
    const declaration = { dependencies: { shared: "^1.2.0" } };

    expect(
      resolveDependencyInstallPlan(
        [requirement],
        declaration,
        new Map([["shared", "1.5.0"]])
      )
    ).toEqual({ packagesToAdd: [], packagesToInstall: [] });
    expect(() =>
      resolveDependencyInstallPlan(
        [requirement],
        declaration,
        new Map([["shared", "1.1.0"]])
      )
    ).toThrow('Installed dependency "shared@1.1.0"');
    expect(() =>
      resolveDependencyInstallPlan(
        [requirement],
        { dependencies: { shared: "^1.0.0" } },
        new Map([["shared", "1.5.0"]])
      )
    ).toThrow("declared as ^1.0.0, which allows versions outside");
  });

  it("plans an install when a declared dependency is not installed", () => {
    const [requirement] = resolveDependencyRequirements([
      { component: "alpha", specification: "shared@^1.2.0" },
    ]);

    expect(
      resolveDependencyInstallPlan(
        [requirement],
        { devDependencies: { shared: "^1.2.0" } },
        new Map()
      )
    ).toEqual({ packagesToAdd: [], packagesToInstall: ["shared"] });
  });

  it("reads installed versions through package exports", () => {
    const projectRoot = mkdtempSync(
      path.join(os.tmpdir(), "frakment-installed-dependency-")
    );
    const packageRoot = path.join(
      projectRoot,
      "node_modules",
      "@scope",
      "shared"
    );

    try {
      mkdirSync(packageRoot, { recursive: true });
      writeFileSync(
        path.join(projectRoot, "package.json"),
        JSON.stringify({ name: "fixture" })
      );
      writeFileSync(
        path.join(packageRoot, "package.json"),
        JSON.stringify({
          exports: { "./feature": "./index.js" },
          name: "@scope/shared",
          version: "1.7.0",
        })
      );
      writeFileSync(path.join(packageRoot, "index.js"), "module.exports = {};");

      expect(getInstalledDependencyVersion(projectRoot, "@scope/shared")).toBe(
        "1.7.0"
      );
      expect(getInstalledDependencyVersion(projectRoot, "@scope/missing")).toBe(
        undefined
      );
    } finally {
      rmSync(projectRoot, { force: true, recursive: true });
    }
  });
});

describe("package manager detection", () => {
  it("detects the modern Bun lockfile", () => {
    const projectRoot = mkdtempSync(path.join(os.tmpdir(), "frakment-bun-"));

    try {
      writeFileSync(path.join(projectRoot, "bun.lock"), "");
      expect(detectPackageManager(projectRoot)).toBe("bun");
    } finally {
      rmSync(projectRoot, { force: true, recursive: true });
    }
  });
});

describe("registry index validation", () => {
  it("accepts a component list with optional descriptions", () => {
    expect(
      isRegistryIndex({
        components: [{ name: "button" }, { name: "card", description: "Card" }],
      })
    ).toBe(true);
  });

  it.each([
    null,
    {},
    { components: "button" },
    { components: [{ name: 12 }] },
    { components: [{ name: "button", description: false }] },
  ])("rejects malformed registry indexes", (index) => {
    expect(isRegistryIndex(index)).toBe(false);
  });
});

describe("rewriteImports", () => {
  const src = `import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Card } from "@/components/card";
export { cn, Button, Card };
`;

  it("is a no-op with default aliases", () => {
    expect(rewriteImports(src, undefined)).toBe(src);
    expect(rewriteImports(src, {})).toBe(src);
  });

  it("rewrites ui, components, and utils prefixes", () => {
    const out = rewriteImports(src, {
      components: "~/components",
      ui: "~/ui",
      utils: "~/lib/cn",
    });
    expect(out).toContain('from "~/ui/button"');
    expect(out).toContain('from "~/lib/cn"');
    expect(out).toContain('from "~/components/card"');
    expect(out).not.toContain("@/components/ui/");
    expect(out).not.toContain("@/lib/utils");
  });

  it("derives ui from components when ui is omitted", () => {
    const out = rewriteImports(src, { components: "~/components" });
    expect(out).toContain('from "~/components/ui/button"');
    expect(out).toContain('from "~/components/card"');
  });

  it("does not rewrite unrelated @/lib paths", () => {
    const input = 'import { parseMotion } from "@/lib/motion";\n';
    const out = rewriteImports(input, { utils: "~/lib/cn" });
    expect(out).toBe(input);
  });
});

describe("registry selection", () => {
  const web = "https://www.arrafi.dev/frakment/r";
  const config = {
    registries: { web },
    registry: web,
  };

  it("uses the configured default registry", () => {
    expect(resolveRegistryUrl(config, {})).toBe(web);
  });

  it("honors the edited registry as the web default", () => {
    const edited = "https://registry.example.com/web";
    expect(resolveRegistryUrl({ ...config, registry: edited }, {})).toBe(
      edited
    );
  });
  it("uses the configured web registry when no default is set", () => {
    expect(resolveRegistryUrl({ registries: { web } })).toBe(web);
  });

  it("allows an explicit custom registry to override the configured registry", () => {
    const custom = "https://registry.example.com/components";

    expect(resolveRegistryUrl(config, { registry: custom })).toBe(custom);
  });

  it("allows HTTP only for localhost and literal loopback addresses", () => {
    expect(resolveRegistryUrl({ registry: "http://localhost:3000/r" })).toBe(
      "http://localhost:3000/r"
    );
    expect(resolveRegistryUrl({ registry: "http://127.0.0.1:3000/r" })).toBe(
      "http://127.0.0.1:3000/r"
    );
    expect(resolveRegistryUrl({ registry: "http://[::1]:3000/r" })).toBe(
      "http://[::1]:3000/r"
    );
    expect(() =>
      resolveRegistryUrl({ registry: "http://registry.example/r" })
    ).toThrow("must use HTTPS");
  });

  it("validates exact Sigstore identities for custom registries", () => {
    expect(
      resolveRegistryTrustPolicy({
        certificateIdentityURI: "https://github.com/acme/sign.yml",
        certificateIssuer: "https://token.actions.githubusercontent.com",
      })
    ).toEqual({
      certificateIdentityURI: "https://github.com/acme/sign.yml",
      certificateIssuer: "https://token.actions.githubusercontent.com",
    });
    expect(() =>
      resolveRegistryTrustPolicy({
        certificateIdentityURI: "http://github.com/acme/sign.yml",
        certificateIssuer: "https://token.actions.githubusercontent.com",
      })
    ).toThrow("must be HTTPS URLs");
  });

  it("validates the final URL and rejects HTTPS downgrade redirects", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        Response.redirect("http://registry.example/payload.json")
      );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      fetchRegistryResponse(
        "https://registry.example/index.json",
        AbortSignal.timeout(1000)
      )
    ).rejects.toThrow("must not downgrade");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects a response whose final URL differs by downgrading to HTTP", async () => {
    const response = new Response("index");
    Object.defineProperty(response, "url", {
      configurable: true,
      value: "http://registry.example/index.json",
    });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));

    await expect(
      fetchRegistryResponse(
        "https://registry.example/index.json",
        AbortSignal.timeout(1000)
      )
    ).rejects.toThrow("must not downgrade");
  });

  it("follows secure redirects manually", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        Response.redirect("https://cdn.example/index.json")
      )
      .mockResolvedValueOnce(new Response("index"));
    vi.stubGlobal("fetch", fetchMock);

    const response = await fetchRegistryResponse(
      "https://registry.example/index.json",
      AbortSignal.timeout(1000)
    );

    await expect(response.text()).resolves.toBe("index");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][1].redirect).toBe("manual");
  });

  it.each([undefined, "1"])(
    "cancels a response that exceeds its streaming byte limit with Content-Length %s",
    async (contentLength) => {
      let canceled = false;
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new Uint8Array(4));
          controller.enqueue(new Uint8Array(4));
        },
        cancel() {
          canceled = true;
        },
      });
      const headers = contentLength
        ? { "content-length": contentLength }
        : undefined;
      const response = new Response(body, { headers });

      await expect(
        readLimitedResponse(response, 6, "https://registry.example/index.json")
      ).rejects.toThrow("is too large");
      expect(canceled).toBe(true);
    }
  );

  it("limits the decoded size of all files before installation", () => {
    const payloads = [
      {
        files: [
          { content: "aGVsbG8=", encoding: "base64" as const, path: "asset" },
          { content: "é", path: "source.ts" },
        ],
      },
    ];

    expect(getTotalInstalledBytes(payloads, 7)).toBe(7);
    expect(() => getTotalInstalledBytes(payloads, 6)).toThrow(
      "Total installed file size exceeds 6 bytes"
    );
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});
