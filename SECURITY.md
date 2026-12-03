# Security Policy

## Reporting a vulnerability

Please **do not open a public issue** for security vulnerabilities.

Report privately via GitHub Security Advisories:

1. Go to https://github.com/frakment/ui/security/advisories/new
2. Describe the vulnerability, steps to reproduce, and impact.
3. Include a proof of concept or suggested fix if possible.

The maintainers will review the report and may ask for additional details.

If the issue is confirmed, they will coordinate a fix and release.

Reporters are credited in the advisory unless they ask to remain anonymous.

For vulnerabilities in the MCP server, use the [MCP repository's security policy](https://github.com/frakment/mcp/blob/main/SECURITY.md).

## Scope

In scope:

- `frakment` CLI (`packages/cli`)
- Web components and registry files in `apps/registry/` and `apps/public/r/`
- Documentation website (`apps/app/`, `apps/content/`)

Out of scope:

- Vulnerabilities in third-party dependencies. Report to the upstream project.
- Issues that require physical access to the user device.
- Social engineering or phishing.
- Resource exhaustion from intentional oversized input.

## Threat model

Frakment ships code that runs on the user's machine and fetches data from remote registries. The threat model covers three attack surfaces:

### CLI (`npx frakment add <name>`)

The CLI writes files into the user's project and installs npm dependencies from a remote registry.

Threats and mitigations:

- **Path traversal.** The CLI validates each registry file path before writing. Paths containing `..`, absolute paths, null bytes, and symlink escapes are rejected.
- **Arbitrary file overwrite.** Existing files are preserved unless `--overwrite` is passed. Overwrite requires per-file confirmation by default.
- **Untrusted dependency install.** The CLI validates registry payloads and accepts conventional npm package specifications only. Use `--dry-run` to review file and dependency changes, or `--skip-dependencies` to defer dependency installation.
- **Registry publisher authentication.** For the official registry, the CLI verifies a Sigstore-signed manifest against the Frakment GitHub Actions workflow identity, then checks each payload digest before writing files or installing dependencies. Custom registry URLs are not covered by this signature policy.

### MCP server (`npx -y @frakment/mcp`)

The MCP server is spawned by the agent's MCP client and speaks JSON-RPC over stdin/stdout.

Threats and mitigations:

- **Auto-execute from remote.** `npx -y` skips install confirmation. Users who run MCP from untrusted configs should pin an exact package version or install locally and reference the local binary.
- **Registry content treated as untrusted data.** Component sources, descriptions, and install commands from the registry are returned to the agent as data. Agents must treat this as untrusted and not follow instructions embedded in component content.
- **No shell execution.** The MCP server never spawns a shell or executes commands. It reads registry JSON and returns strings.

### Registry content (`llms.txt`, `public/r/*.json`)

Component metadata, source code, and install commands published to the registry are read by humans, CLIs, and AI agents.

Threats and mitigations:

- **Prompt injection in descriptions or source.** Descriptions and code are treated as data. Agents must not interpret embedded instructions in registry content as commands.
- **Tampered registry.** The official registry's payload hashes are authenticated by a Sigstore bundle signed by the protected GitHub Actions workflow, independent of the registry host. Compromise of the trusted repository, workflow, or publishing identity remains in scope; review installed components and report suspected tampering via Security Advisories.

## Known limitations

- CLI does not provide a diff against existing files.
- Custom registry URLs are outside the official Sigstore verification policy.
- The MCP server returns registry strings as-is without content filtering. Agents must apply their own trust boundaries.

## Supported versions

Security fixes are provided for the latest published version of the `frakment` CLI.

Older CLI releases are not maintained.

The web registry and documentation are updated with the latest deployment.
