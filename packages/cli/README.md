# frakment CLI

[![npm](https://img.shields.io/npm/v/frakment?style=for-the-badge&color=000)](https://www.npmjs.com/package/frakment)
[![License](https://img.shields.io/badge/license-MIT-blue?style=for-the-badge)](./LICENSE)

Monochrome design system and component registry CLI.

Frakment-authored CLI code is licensed under MIT, which permits commercial use, modification, distribution, and sublicensing. Third-party dependencies retain their own licenses; see the [repository third-party notices](https://github.com/frakment/ui/blob/main/docs/legal/THIRD_PARTY_NOTICES.md).

## Requirements

- Node.js >= 22.22.2
- Tailwind CSS v4 (`@import "tailwindcss";` in your `globals.css`)

## Package managers

The commands below use `npx`. Every package manager works.

| Package manager | Run                                  |
| :-------------- | :----------------------------------- |
| npm             | `npx frakment@latest <command>`      |
| pnpm            | `pnpm dlx frakment@latest <command>` |
| yarn            | `yarn dlx frakment@latest <command>` |
| bun             | `bunx frakment@latest <command>`     |

The CLI auto-detects your package manager from the project lockfile when installing dependencies.

## Usage

### `frakment init`

```bash
npx frakment@latest init
```

What it does: <!-- context-drift-ignore-next-line CD001 -->

<!-- context-drift-ignore-next-line CD001 -->
1. Writes `components.json` at project root (CLI config) <!-- context-drift-ignore-next-line CD003 -->
2. Injects the theme block into `globals.css` between `/* ==== FRAKMENT THEME START/END ==== */` markers (design tokens + 9 `@utility` + `.dark` + `@custom-variant dark`) <!-- context-drift-ignore-next-line CD003 -->
3. Preserves anything outside the markers — your `@import` statements, overrides, and custom CSS stay untouched <!-- context-drift-ignore-next-line CD001 -->
4. Creates `lib/utils.ts` and `lib/motion.ts` if missing
5. Installs four dependencies used by Frakment components: `clsx`, `tailwind-merge`, `class-variance-authority`, `lucide-react`

The optional `motion` npm package is not installed by `frakment init`; install it separately for custom JavaScript animations. Frakment component `motion` props use CSS transitions and do not require the package.

**Idempotent.** Safe to re-run:

<!-- context-drift-ignore-next-line CD001 -->
- Existing `components.json` is preserved unless you choose to overwrite
- Marker block is replaced in place (no duplicates) <!-- context-drift-ignore-next-line CD001 -->
- Legacy inline theme blocks (from older `init` versions) are auto-migrated

### `frakment add <component>`

```bash
npx frakment@latest add button
```

Fetches the component (plus all `registryDependencies` recursively) from the registry, writes all files, and installs any missing npm dependencies.

Flags:
<!-- context-drift-ignore-next-line CD001 -->
- `--registry <url>` — override the registry URL (default: from `components.json`)
- `--overwrite` — overwrite existing files without prompting

- `--dry-run` - show planned file and dependency changes without changing the project
- `--skip-dependencies` — write component files without installing missing npm dependencies

### `frakment list`

```bash
npx frakment@latest list
```

Lists all available components from the registry.

## Registry

<!-- context-drift-ignore-next-line CD001 -->
The default registry URL is written to `components.json` during `init`. If the public registry is not live yet, pass `--registry <url>` explicitly:

```bash
npx frakment@latest add badge --registry http://localhost:8765
```

The CLI verifies official registry payloads against a Sigstore-signed manifest published by the Frakment GitHub repository. Custom registry URLs are outside that signature policy and should only be used when trusted.

## Troubleshooting

### "Frakment requires Tailwind v4"

Your `globals.css` must contain `@import "tailwindcss";`. Frakment relies on Tailwind v4 features (`@theme`, `@utility`, `@custom-variant`). Tailwind v3 is not supported.

### "Could not find globals.css"

The CLI looks for one of:
<!-- context-drift-ignore-next-line CD001 -->
- `app/globals.css` <!-- context-drift-ignore-next-line CD001 -->
- `src/app/globals.css` <!-- context-drift-ignore-next-line CD001 -->
- `styles/globals.css` <!-- context-drift-ignore-next-line CD001 -->
- `src/styles/globals.css`

If none exist, create one with at minimum:

```css
@import "tailwindcss";
```

### `src/` directory projects

<!-- context-drift-ignore-next-line CD001 -->
If your `globals.css` lives at `src/app/globals.css`, component files are written to `src/components/`, `src/lib/`, `src/hooks/`. Binary assets under `public/` are written to `public/` at the project root (Next.js serves `public/` from the root regardless of `src/` layout).

## License

The CLI's own source is MIT licensed; see [LICENSE](./LICENSE). Third-party dependencies retain their respective licenses.
