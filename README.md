# open-api-converter

Command line tool to convert an **API Blueprint** file (`.apib`) into an **OpenAPI 3** output file (YAML by default).

## Setup

```bash
npm install
```

## Usage

```bash
node bin/apib2openapi.js path/to/api.apib -o path/to/openapi.yaml
```

Or via npm:

```bash
npm run convert -- path/to/api.apib -o path/to/openapi.yaml
```

### Options

- `-o, --output <file>`: output file path (defaults to `<input>.openapi.yaml`)
- `-s, --syntax <yaml|json>`: output syntax (default: `yaml`)
- `--order <openapi|alpha>`: top-level field ordering (default: `openapi`)
- `--check`: validate the converted spec
- `--dummy`: fill missing required fields with dummy data

## Smoke test

```bash
npm run test:smoke
```

## Render OpenAPI to HTML (Swagger UI)

```bash
node bin/openapi2html.js path/to/openapi.yaml -o path/to/openapi.html
```

This generates a **self-contained, enterprise-style** two-pane docs page:

- Left: searchable endpoint list (grouped by tag)
- Right: endpoint details (parameters, request body, responses, schemas)

