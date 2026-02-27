#!/usr/bin/env node
/* eslint-disable no-console */

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { Command } = require("commander");
const Converter = require("api-spec-converter");

function defaultOutputPath(inputPath) {
  const dir = path.dirname(inputPath);
  const base = path.basename(inputPath, path.extname(inputPath));
  return path.join(dir, `${base}.openapi.yaml`);
}

async function main() {
  const program = new Command();

  program
    .name("apib2openapi")
    .description("Convert an API Blueprint (.apib) to an OpenAPI 3 file (yaml/json).")
    .argument("<input>", "Path to .apib file")
    .option("-o, --output <file>", "Output file path (defaults next to input)")
    .option("-s, --syntax <syntax>", "Output syntax: yaml|json", "yaml")
    .option("--order <order>", "Top-level field ordering: openapi|alpha", "openapi")
    .option("--check", "Validate the converted spec")
    .option("--dummy", "Fill missing required fields with dummy data")
    .version("0.1.0");

  program.parse(process.argv);

  const inputPath = program.args[0];
  const opts = program.opts();

  const resolvedInputPath = path.resolve(inputPath);
  const outputPath = path.resolve(opts.output ?? defaultOutputPath(inputPath));
  const syntax = String(opts.syntax || "yaml").toLowerCase();
  const order = String(opts.order || "openapi").toLowerCase();

  if (syntax !== "yaml" && syntax !== "json") {
    throw new Error(`Invalid --syntax "${opts.syntax}". Use "yaml" or "json".`);
  }
  if (order !== "openapi" && order !== "alpha") {
    throw new Error(`Invalid --order "${opts.order}". Use "openapi" or "alpha".`);
  }

  // drafter.js (used under the hood) rejects CRLF input on Windows.
  // Keep `source` as a filename (not a raw string), otherwise api-spec-converter
  // may mis-detect it as a URL (e.g. because "FORMAT: 1A" contains ":").
  const original = fs.readFileSync(resolvedInputPath, "utf8");
  const normalized = original.replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  let tmpDir = null;
  let sourcePath = resolvedInputPath;
  if (normalized !== original) {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "apib2openapi-"));
    sourcePath = path.join(tmpDir, path.basename(resolvedInputPath));
    fs.writeFileSync(sourcePath, normalized, "utf8");
  }

  let converted;
  try {
    converted = await Converter.convert({
      from: "api_blueprint",
      to: "openapi_3",
      source: sourcePath,
    });
  } finally {
    if (tmpDir) fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  if (opts.dummy) converted.fillMissing();

  if (opts.check) {
    const result = await converted.validate();
    if (result?.warnings?.length) {
      console.error(JSON.stringify({ warnings: result.warnings }, null, 2));
    }
    if (result?.errors?.length) {
      console.error(JSON.stringify({ errors: result.errors }, null, 2));
      process.exitCode = 2;
      return;
    }
  }

  const outStr = converted.stringify({ syntax, order });

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, outStr, "utf8");

  console.log(`Wrote ${outputPath}`);
}

main().catch((err) => {
  console.error(err?.stack || String(err));
  process.exitCode = 1;
});

