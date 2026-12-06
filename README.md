<div>

# Frakment

Composable, accessible and customizable UI primitives for React with motion built in.

</div>

<img src="apps/assets/hero-dark.webp" alt="Frakment homepage" width="100%">

```bash
npx frakment@latest init
npx frakment add accordion
```

Inspired by shadcn/ui’s visual style, Frakment offers its own independently developed components.

- **46 registry entries** across primitives, AI elements, blocks, and utilities
- **Accessibility checks** — selected web components have axe tests and focused keyboard/ARIA interaction tests
- **Configurable web transitions** — supported components expose CSS motion controls

Counts refer to registry entries, not individual exports; compound entries may expose multiple related components.

## Requirements

Node.js `>=22.22.2` · React `19` · Tailwind CSS `v4`

## Package manager

Both **npm** and **pnpm** are supported. CI runs every PR against both, and the workspace scripts detect the active package manager automatically.

```bash
npm ci && npm run build
pnpm install --frozen-lockfile && pnpm build
```

## Contributing

See [CONTRIBUTING.md](https://github.com/frakment/ui/blob/main/CONTRIBUTING.md) for contribution guidelines, package manager policy, lockfile rules, and troubleshooting.

For questions and community standards, see the [organization Support guide](https://github.com/frakment/.github/blob/main/SUPPORT.md) and [Code of Conduct](https://github.com/frakment/.github/blob/main/CODE_OF_CONDUCT.md); security reports are handled under [SECURITY.md](./SECURITY.md).

## License

Licensed under the [MIT License](./LICENSE).
