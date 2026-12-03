import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  assertSafePath,
  getDependencyName,
  resolveRegistryUrl,
  rewriteImports,
  validateRegistryPayload,
} from "../../src/commands/add.ts";
import { isRegistryIndex } from "../../src/commands/list.ts";
import { detectPackageManager } from "../../src/utils/detect.ts";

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

describe("dependency names", () => {
  it("keeps scoped package names intact with or without a version", () => {
    expect(getDependencyName("@scope/package")).toBe("@scope/package");
    expect(getDependencyName("@scope/package@^1.0.0")).toBe("@scope/package");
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
});
