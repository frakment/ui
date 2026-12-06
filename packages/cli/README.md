# Frakment

A CLI for adding components to your project.

## Requirements

- Node.js >= 22.22.2
- Tailwind CSS v4

The CLI auto-detects your package manager from the project lockfile when installing dependencies.

## Usage

Use the init command to initialize dependencies for a new project.

The init command installs dependencies, adds the cn util, configures Tailwind CSS, and CSS variables for the project.

```bash
npx frakment@latest init
```

## Add

Use the add command to add components to your project. The add command adds a component to your project and installs all required dependencies.

```bash
npx frakment add [component]
```

### Example

```bash
npx frakment add accordion
```

## License

Licensed under the [MIT License](./LICENSE).
