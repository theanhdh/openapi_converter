#!/usr/bin/env node
/* eslint-disable no-console */

const fs = require("node:fs");
const path = require("node:path");

const { Command } = require("commander");
const yaml = require("js-yaml");

function defaultOutputPath(inputPath) {
  const dir = path.dirname(inputPath);
  const base = path.basename(inputPath, path.extname(inputPath));
  return path.join(dir, `${base}.html`);
}

function parseOpenApiSpec(raw, inputPath) {
  const ext = path.extname(inputPath).toLowerCase();
  const trimmed = raw.trim();

  if (ext === ".json" || trimmed.startsWith("{") || trimmed.startsWith("[")) {
    return JSON.parse(raw);
  }

  return yaml.load(raw);
}

function buildHtml({ title, spec }) {
  const specJson = JSON.stringify(spec);
  const safeTitle = String(title ?? "API Reference")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${safeTitle}</title>
    <style>
      :root {
        --bg: #0b1220;
        --panel: rgba(255, 255, 255, 0.06);
        --panel-2: rgba(255, 255, 255, 0.08);
        --text: rgba(255, 255, 255, 0.92);
        --muted: rgba(255, 255, 255, 0.68);
        --faint: rgba(255, 255, 255, 0.45);
        --border: rgba(255, 255, 255, 0.10);
        --shadow: rgba(0, 0, 0, 0.35);
        --accent: #7dd3fc;
        --accent-2: #a78bfa;

        --get: #22c55e;
        --post: #3b82f6;
        --put: #f59e0b;
        --patch: #f97316;
        --delete: #ef4444;
        --head: #84cc16;
        --options: #14b8a6;
      }

      * { box-sizing: border-box; }
      html, body { height: 100%; margin: 0; background: var(--bg); color: var(--text); }
      body {
        font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, "Apple Color Emoji", "Segoe UI Emoji";
        line-height: 1.35;
      }

      a { color: inherit; }

      .app {
        height: 100%;
        display: grid;
        grid-template-rows: auto 1fr;
      }

      .topbar {
        display: flex;
        gap: 12px;
        align-items: center;
        padding: 14px 16px;
        border-bottom: 1px solid var(--border);
        background: linear-gradient(180deg, rgba(255,255,255,0.08), rgba(255,255,255,0.04));
      }
      .brand {
        display: flex;
        align-items: baseline;
        gap: 10px;
        min-width: 260px;
      }
      .title {
        font-weight: 650;
        letter-spacing: 0.2px;
      }
      .subtitle {
        color: var(--muted);
        font-size: 12px;
      }
      .pill {
        font-size: 12px;
        color: var(--muted);
        border: 1px solid var(--border);
        background: rgba(255,255,255,0.05);
        padding: 6px 10px;
        border-radius: 999px;
      }
      .spacer { flex: 1; }
      .search {
        width: min(520px, 48vw);
        max-width: 680px;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 10px;
        border-radius: 12px;
        background: rgba(255,255,255,0.06);
        border: 1px solid var(--border);
      }
      .search input {
        width: 100%;
        background: transparent;
        border: 0;
        outline: none;
        color: var(--text);
        font-size: 14px;
      }
      .search input::placeholder { color: var(--faint); }

      .layout {
        min-height: 0;
        display: grid;
        grid-template-columns: 340px 1fr;
      }

      .nav {
        min-height: 0;
        border-right: 1px solid var(--border);
        background: rgba(255,255,255,0.03);
        overflow: auto;
      }
      .nav-inner { padding: 12px; }
      .nav-group {
        margin-bottom: 12px;
        border: 1px solid var(--border);
        border-radius: 14px;
        background: rgba(255,255,255,0.04);
        overflow: hidden;
        box-shadow: 0 10px 30px var(--shadow);
      }
      .nav-group-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 10px 12px;
        border-bottom: 1px solid var(--border);
        background: rgba(255,255,255,0.04);
      }
      .nav-group-title { font-weight: 600; font-size: 13px; color: var(--text); }
      .nav-group-count { font-size: 12px; color: var(--muted); }
      .nav-items { display: grid; }

      .nav-item {
        cursor: pointer;
        display: grid;
        grid-template-columns: 64px 1fr;
        gap: 10px;
        padding: 10px 12px;
        border-top: 1px solid rgba(255,255,255,0.06);
        background: transparent;
      }
      .nav-item:hover { background: rgba(255,255,255,0.06); }
      .nav-item.active {
        background: linear-gradient(90deg, rgba(125, 211, 252, 0.18), rgba(167, 139, 250, 0.12));
      }
      .method {
        justify-self: start;
        align-self: start;
        font-weight: 700;
        font-size: 11px;
        letter-spacing: 0.6px;
        padding: 6px 8px;
        border-radius: 10px;
        border: 1px solid rgba(255,255,255,0.14);
        background: rgba(255,255,255,0.06);
        text-transform: uppercase;
      }
      .method.get { color: var(--get); }
      .method.post { color: var(--post); }
      .method.put { color: var(--put); }
      .method.patch { color: var(--patch); }
      .method.delete { color: var(--delete); }
      .method.head { color: var(--head); }
      .method.options { color: var(--options); }

      .nav-main { min-width: 0; }
      .nav-path { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace; font-size: 12px; color: var(--text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .nav-summary { font-size: 12px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 2px; }

      .content {
        min-height: 0;
        overflow: auto;
        padding: 16px 18px 28px;
      }
      .card {
        border: 1px solid var(--border);
        border-radius: 16px;
        background: rgba(255,255,255,0.04);
        box-shadow: 0 10px 30px var(--shadow);
        overflow: hidden;
      }
      .card-header {
        padding: 14px 16px;
        border-bottom: 1px solid var(--border);
        background: rgba(255,255,255,0.04);
        display: flex;
        gap: 12px;
        align-items: center;
        flex-wrap: wrap;
      }
      .op-title { font-weight: 650; font-size: 16px; }
      .op-path { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace; color: var(--muted); }
      .card-body { padding: 16px; }

      .section { margin-top: 16px; }
      .section h3 {
        margin: 0 0 10px;
        font-size: 13px;
        letter-spacing: 0.4px;
        text-transform: uppercase;
        color: var(--muted);
      }

      .kv { display: grid; grid-template-columns: 140px 1fr; gap: 10px; }
      .k { color: var(--muted); font-size: 13px; }
      .v { color: var(--text); font-size: 13px; }

      table {
        width: 100%;
        border-collapse: collapse;
        border: 1px solid var(--border);
        border-radius: 12px;
        overflow: hidden;
        background: rgba(255,255,255,0.03);
      }
      th, td { padding: 10px 10px; border-bottom: 1px solid rgba(255,255,255,0.08); vertical-align: top; text-align: left; }
      th { font-size: 12px; color: var(--muted); font-weight: 600; background: rgba(255,255,255,0.04); }
      td { font-size: 13px; color: var(--text); }
      tr:last-child td { border-bottom: 0; }

      code.inline {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
        font-size: 12px;
        padding: 2px 6px;
        border-radius: 8px;
        border: 1px solid rgba(255,255,255,0.12);
        background: rgba(255,255,255,0.06);
        color: var(--text);
      }
      pre {
        margin: 0;
        padding: 12px;
        border-radius: 14px;
        border: 1px solid rgba(255,255,255,0.12);
        background: rgba(0,0,0,0.35);
        overflow: auto;
        color: rgba(255,255,255,0.92);
        box-shadow: inset 0 1px 0 rgba(255,255,255,0.06);
      }
      pre code {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
        font-size: 12px;
        line-height: 1.5;
      }

      details {
        border: 1px solid rgba(255,255,255,0.10);
        border-radius: 12px;
        background: rgba(255,255,255,0.03);
        padding: 10px 12px;
      }
      details > summary {
        cursor: pointer;
        color: var(--text);
        font-weight: 600;
        list-style: none;
      }
      details > summary::-webkit-details-marker { display: none; }
      .schema-node { margin-top: 10px; }
      .schema-prop { display: grid; grid-template-columns: 220px 1fr; gap: 10px; padding: 8px 0; border-top: 1px dashed rgba(255,255,255,0.10); }
      .schema-prop:first-child { border-top: 0; padding-top: 0; }
      .schema-name { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace; font-size: 12px; color: var(--text); }
      .schema-meta { font-size: 12px; color: var(--muted); }
      .empty {
        padding: 26px 18px;
        border: 1px dashed rgba(255,255,255,0.18);
        border-radius: 16px;
        color: var(--muted);
        background: rgba(255,255,255,0.02);
      }

      @media (max-width: 980px) {
        .layout { grid-template-columns: 1fr; }
        .nav { border-right: 0; border-bottom: 1px solid var(--border); }
        .brand { min-width: 0; }
        .search { width: 100%; }
      }
    </style>
  </head>
  <body>
    <div class="app">
      <div class="topbar">
        <div class="brand">
          <div class="title" id="docTitle">${safeTitle}</div>
          <div class="subtitle" id="docSubtitle"></div>
        </div>
        <div class="pill" id="serverPill"></div>
        <div class="spacer"></div>
        <div class="search" title="Search by method, path, summary, tag">
          <span style="color: var(--faint); font-size: 12px;">Search</span>
          <input id="searchInput" placeholder="e.g. GET /pets, create pet, tag:pets" />
        </div>
      </div>

      <div class="layout">
        <div class="nav">
          <div class="nav-inner" id="nav"></div>
        </div>
        <div class="content">
          <div id="content"></div>
        </div>
      </div>
    </div>

    <script>
      const spec = ${specJson};

      const HTTP_METHODS = ["get","post","put","patch","delete","head","options","trace"];
      const navEl = document.getElementById("nav");
      const contentEl = document.getElementById("content");
      const searchInput = document.getElementById("searchInput");

      function escapeHtml(s) {
        return String(s ?? "")
          .replaceAll("&", "&amp;")
          .replaceAll("<", "&lt;")
          .replaceAll(">", "&gt;")
          .replaceAll('"', "&quot;")
          .replaceAll("'", "&#39;");
      }

      function toId(method, path) {
        return encodeURIComponent(method.toUpperCase() + " " + path);
      }

      function pick(arr, fallback) {
        return Array.isArray(arr) && arr.length ? arr : fallback;
      }

      function uniqByKey(items, keyFn) {
        const seen = new Set();
        const out = [];
        for (const it of items) {
          const k = keyFn(it);
          if (seen.has(k)) continue;
          seen.add(k);
          out.push(it);
        }
        return out;
      }

      function buildOperationsIndex(spec) {
        const ops = [];
        const paths = spec?.paths || {};
        for (const p of Object.keys(paths)) {
          const pathItem = paths[p] || {};
          const pathParams = Array.isArray(pathItem.parameters) ? pathItem.parameters : [];
          for (const method of HTTP_METHODS) {
            const op = pathItem[method];
            if (!op) continue;
            const id = toId(method, p);
            const tags = pick(op.tags, pick(spec.tags?.map(t => t.name), ["General"]));
            const tag = tags[0] || "General";
            const summary = op.summary || op.operationId || (method.toUpperCase() + " " + p);
            const description = op.description || "";

            const opParams = Array.isArray(op.parameters) ? op.parameters : [];
            const parameters = uniqByKey([...pathParams, ...opParams], (x) => (x?.in || "") + ":" + (x?.name || ""));

            ops.push({
              id,
              method,
              path: p,
              tag,
              tags,
              summary,
              description,
              operationId: op.operationId || "",
              deprecated: Boolean(op.deprecated),
              parameters,
              requestBody: op.requestBody || null,
              responses: op.responses || {},
              security: op.security ?? null,
            });
          }
        }
        return ops;
      }

      function groupBy(items, keyFn) {
        const m = new Map();
        for (const it of items) {
          const k = keyFn(it);
          if (!m.has(k)) m.set(k, []);
          m.get(k).push(it);
        }
        return m;
      }

      function methodClass(method) {
        return String(method || "").toLowerCase();
      }

      function formatType(schema) {
        if (!schema) return "";
        if (schema.$ref) return schema.$ref.split("/").slice(-1)[0];
        if (schema.type) return schema.type;
        if (schema.oneOf) return "oneOf";
        if (schema.anyOf) return "anyOf";
        if (schema.allOf) return "allOf";
        return "";
      }

      function resolveRef(ref) {
        if (!ref || typeof ref !== "string") return null;
        if (!ref.startsWith("#/")) return null;
        const parts = ref.slice(2).split("/");
        let cur = spec;
        for (const part of parts) {
          if (!cur) return null;
          cur = cur[part];
        }
        return cur || null;
      }

      function renderSchema(schema, depth = 0, seen = new Set()) {
        if (!schema) return '<div class="schema-meta">No schema</div>';

        if (schema.$ref) {
          const name = schema.$ref.split("/").slice(-1)[0];
          const key = schema.$ref;
          if (seen.has(key)) {
            return '<div class="schema-meta"><code class="inline">$ref</code> ' + escapeHtml(name) + " (recursive)</div>";
          }
          seen.add(key);
          const resolved = resolveRef(schema.$ref);
          return \`
            <details open>
              <summary>\${escapeHtml(name)} <span class="schema-meta">(\${escapeHtml(formatType(resolved) || "schema")})</span></summary>
              <div class="schema-node">\${renderSchema(resolved, depth + 1, seen)}</div>
            </details>
          \`;
        }

        const title = schema.title || schema.name || "";
        const type = formatType(schema);
        const desc = schema.description || "";
        const required = Array.isArray(schema.required) ? schema.required : [];

        const headerBits = [];
        if (title) headerBits.push("<code class=\\"inline\\">" + escapeHtml(title) + "</code>");
        if (type) headerBits.push("<code class=\\"inline\\">" + escapeHtml(type) + "</code>");
        if (schema.format) headerBits.push("<code class=\\"inline\\">" + escapeHtml(schema.format) + "</code>");
        if (Array.isArray(schema.enum) && schema.enum.length) headerBits.push("<code class=\\"inline\\">enum</code>");

        const header = headerBits.join(" ");

        if (schema.oneOf || schema.anyOf || schema.allOf) {
          const kind = schema.oneOf ? "oneOf" : schema.anyOf ? "anyOf" : "allOf";
          const list = schema[kind] || [];
          const inner = list
            .map((s, i) => \`<div class="schema-prop"><div class="schema-name">Option \${i + 1}</div><div>\${renderSchema(s, depth + 1, new Set(seen))}</div></div>\`)
            .join("");
          return \`
            <div>
              \${header ? "<div style=\\"margin-bottom:8px\\">" + header + "</div>" : ""}
              \${desc ? "<div class=\\"schema-meta\\" style=\\"margin-bottom:8px\\">" + escapeHtml(desc) + "</div>" : ""}
              <details open>
                <summary>\${escapeHtml(kind)} <span class="schema-meta">(\${list.length} option(s))</span></summary>
                <div class="schema-node">\${inner || '<div class="schema-meta">No options</div>'}</div>
              </details>
            </div>
          \`;
        }

        if (schema.type === "array" && schema.items) {
          return \`
            <div>
              \${header ? "<div style=\\"margin-bottom:8px\\">" + header + "</div>" : ""}
              \${desc ? "<div class=\\"schema-meta\\" style=\\"margin-bottom:8px\\">" + escapeHtml(desc) + "</div>" : ""}
              <details open>
                <summary>Items <span class="schema-meta">(\${escapeHtml(formatType(schema.items) || "schema")})</span></summary>
                <div class="schema-node">\${renderSchema(schema.items, depth + 1, new Set(seen))}</div>
              </details>
            </div>
          \`;
        }

        const props = schema.properties && typeof schema.properties === "object" ? schema.properties : null;
        if (props) {
          const rows = Object.keys(props).map((k) => {
            const s = props[k];
            const isReq = required.includes(k);
            const metaParts = [];
            const t = formatType(s);
            if (t) metaParts.push(t);
            if (s && s.format) metaParts.push(s.format);
            if (isReq) metaParts.push("required");
            if (Array.isArray(s?.enum) && s.enum.length) metaParts.push("enum");
            const meta = metaParts.length ? metaParts.join(" • ") : "";
            const d = s?.description ? escapeHtml(s.description) : "";
            return \`
              <div class="schema-prop">
                <div>
                  <div class="schema-name">\${escapeHtml(k)}</div>
                  \${meta ? '<div class="schema-meta">' + escapeHtml(meta) + "</div>" : ""}
                </div>
                <div>
                  \${d ? '<div class="schema-meta" style="margin-bottom:8px">' + d + "</div>" : ""}
                  \${renderSchema(s, depth + 1, new Set(seen))}
                </div>
              </div>
            \`;
          }).join("");

          return \`
            <div>
              \${header ? "<div style=\\"margin-bottom:8px\\">" + header + "</div>" : ""}
              \${desc ? "<div class=\\"schema-meta\\" style=\\"margin-bottom:8px\\">" + escapeHtml(desc) + "</div>" : ""}
              <details open>
                <summary>Properties <span class="schema-meta">(\${Object.keys(props).length})</span></summary>
                <div class="schema-node">\${rows || '<div class="schema-meta">No properties</div>'}</div>
              </details>
            </div>
          \`;
        }

        if (schema.example !== undefined) {
          try {
            return \`
              <div>
                \${header ? "<div style=\\"margin-bottom:8px\\">" + header + "</div>" : ""}
                \${desc ? "<div class=\\"schema-meta\\" style=\\"margin-bottom:8px\\">" + escapeHtml(desc) + "</div>" : ""}
                <div class="schema-meta">Example:</div>
                <pre><code>\${escapeHtml(JSON.stringify(schema.example, null, 2))}</code></pre>
              </div>
            \`;
          } catch (_) {}
        }

        return \`
          <div>
            \${header ? "<div style=\\"margin-bottom:8px\\">" + header + "</div>" : ""}
            \${desc ? "<div class=\\"schema-meta\\">" + escapeHtml(desc) + "</div>" : '<div class="schema-meta">Schema available</div>'}
          </div>
        \`;
      }

      function renderParameters(params) {
        if (!params || !params.length) return '<div class="schema-meta">No parameters</div>';
        const rows = params.map((p) => {
          const type = formatType(p.schema) || "";
          return \`
            <tr>
              <td><code class="inline">\${escapeHtml(p.name || "")}</code></td>
              <td>\${escapeHtml(p.in || "")}</td>
              <td>\${escapeHtml(type)}</td>
              <td>\${p.required ? "Yes" : "No"}</td>
              <td>\${escapeHtml(p.description || "")}</td>
            </tr>
          \`;
        }).join("");

        return \`
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>In</th>
                <th>Type</th>
                <th>Required</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>\${rows}</tbody>
          </table>
        \`;
      }

      function pickExample(content) {
        if (!content || typeof content !== "object") return null;
        if (content.example !== undefined) return content.example;
        if (content.examples && typeof content.examples === "object") {
          const firstKey = Object.keys(content.examples)[0];
          const ex = content.examples[firstKey];
          if (ex && ex.value !== undefined) return ex.value;
        }
        return null;
      }

      function renderRequestBody(rb) {
        if (!rb) return '<div class="schema-meta">Request body not defined in spec</div>';
        const content = rb.content || {};
        const types = Object.keys(content);
        if (!types.length) return '<div class="schema-meta">No request body content</div>';

        return types.map((ct) => {
          const c = content[ct] || {};
          const schema = c.schema || null;
          const example = pickExample(c);
          return \`
            <details open style="margin-top:10px">
              <summary>\${escapeHtml(ct)}</summary>
              <div class="schema-node">
                <div class="schema-meta" style="margin-bottom:8px">Schema</div>
                \${renderSchema(schema)}
                \${example !== null ? '<div class="section" style="margin-top:12px"><h3>Example</h3><pre><code>' + escapeHtml(JSON.stringify(example, null, 2)) + '</code></pre></div>' : ""}
              </div>
            </details>
          \`;
        }).join("");
      }

      function renderResponses(responses) {
        const codes = responses && typeof responses === "object" ? Object.keys(responses) : [];
        if (!codes.length) return '<div class="schema-meta">No responses</div>';

        return codes.sort().map((code) => {
          const r = responses[code] || {};
          const content = r.content || {};
          const types = Object.keys(content);
          const body = types.length
            ? types.map((ct) => {
                const c = content[ct] || {};
                const schema = c.schema || null;
                const example = pickExample(c);
                return \`
                  <details open style="margin-top:10px">
                    <summary>\${escapeHtml(ct)}</summary>
                    <div class="schema-node">
                      <div class="schema-meta" style="margin-bottom:8px">Schema</div>
                      \${renderSchema(schema)}
                      \${example !== null ? '<div class="section" style="margin-top:12px"><h3>Example</h3><pre><code>' + escapeHtml(JSON.stringify(example, null, 2)) + '</code></pre></div>' : ""}
                    </div>
                  </details>
                \`;
              }).join("")
            : '<div class="schema-meta">No response body</div>';

          return \`
            <details open style="margin-top:10px">
              <summary>\${escapeHtml(code)} <span class="schema-meta">\${escapeHtml(r.description || "")}</span></summary>
              <div class="schema-node">\${body}</div>
            </details>
          \`;
        }).join("");
      }

      function renderOperation(op) {
        const methodLabel = op.method.toUpperCase();
        const methodCls = methodClass(op.method);
        const subtitle = op.tag ? "Tag: " + op.tag : "";
        const serverUrl = Array.isArray(spec.servers) && spec.servers[0]?.url ? spec.servers[0].url : "";
        const opKey = op.id;

        document.getElementById("docSubtitle").textContent = subtitle;
        document.getElementById("serverPill").textContent = serverUrl ? ("Server: " + serverUrl) : "No server configured";

        const desc = op.description ? '<div class="schema-meta" style="margin-top:10px">' + escapeHtml(op.description) + "</div>" : "";

        const tryItDisabled = !serverUrl;

        contentEl.innerHTML = \`
          <div class="card">
            <div class="card-header">
              <div class="method \${methodCls}">\${escapeHtml(methodLabel)}</div>
              <div style="min-width:0">
                <div class="op-title">\${escapeHtml(op.summary || (methodLabel + " " + op.path))}</div>
                <div class="op-path">\${escapeHtml(op.path)}</div>
                \${desc}
              </div>
            </div>
            <div class="card-body">
              <div class="section">
                <h3>Execute</h3>
                <div class="schema-meta" style="margin-bottom:10px">
                  Requests run in your browser using <code class="inline">fetch()</code>.
                  Your API must allow CORS for this to work.
                </div>
                <div style="display:grid; gap:10px">
                  <div class="kv" style="align-items:center">
                    <div class="k">Base URL</div>
                    <div class="v">
                      <input
                        id="baseUrl-\${opKey}"
                        value="\${escapeHtml(serverUrl)}"
                        \${tryItDisabled ? "disabled" : ""}
                        style="width:100%; padding:10px 12px; border-radius:12px; border:1px solid var(--border); background:rgba(255,255,255,0.05); color:var(--text); outline:none;"
                      />
                      \${tryItDisabled ? '<div class="schema-meta" style="margin-top:6px">No <code class="inline">servers</code> entry found in spec; add one to enable Execute.</div>' : ""}
                    </div>
                  </div>

                  <details open>
                    <summary>Inputs</summary>
                    <div class="schema-node" style="display:grid; gap:12px">
                      <div>
                        <div class="schema-meta" style="margin:6px 0 8px">Parameters</div>
                        <div id="paramInputs-\${opKey}"></div>
                      </div>

                      <div>
                        <div class="schema-meta" style="margin:6px 0 8px">Headers</div>
                        <textarea
                          id="headerInput-\${opKey}"
                          placeholder="Optional. One per line, e.g.&#10;Authorization: Bearer &lt;token&gt;&#10;X-Correlation-Id: 123"
                          \${tryItDisabled ? "disabled" : ""}
                          style="width:100%; min-height:96px; padding:10px 12px; border-radius:12px; border:1px solid var(--border); background:rgba(255,255,255,0.05); color:var(--text); outline:none; resize:vertical;"
                        ></textarea>
                      </div>

                      <div>
                        <div class="schema-meta" style="margin:6px 0 8px">Request Body</div>
                        <div id="requestBodyInputs-\${opKey}"></div>
                      </div>
                    </div>
                  </details>

                  <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap">
                    <button
                      id="executeBtn-\${opKey}"
                      \${tryItDisabled ? "disabled" : ""}
                      style="cursor:pointer; padding:10px 14px; border-radius:12px; border:1px solid rgba(255,255,255,0.16); background:linear-gradient(90deg, rgba(125,211,252,0.20), rgba(167,139,250,0.16)); color:var(--text); font-weight:650;"
                    >Execute</button>
                    <div class="schema-meta" id="executeHint-\${opKey}">\${tryItDisabled ? "Execution disabled." : ""}</div>
                  </div>

                  <details open>
                    <summary>Response</summary>
                    <div class="schema-node" style="display:grid; gap:10px">
                      <div class="kv">
                        <div class="k">Status</div>
                        <div class="v" id="respStatus-\${opKey}"><span class="schema-meta">Not executed</span></div>
                        <div class="k">URL</div>
                        <div class="v" id="respUrl-\${opKey}"><span class="schema-meta">—</span></div>
                      </div>
                      <div>
                        <div class="schema-meta" style="margin-bottom:8px">Headers</div>
                        <pre><code id="respHeaders-\${opKey}">—</code></pre>
                      </div>
                      <div>
                        <div class="schema-meta" style="margin-bottom:8px">Body</div>
                        <pre><code id="respBody-\${opKey}">—</code></pre>
                      </div>
                    </div>
                  </details>
                </div>
              </div>

              <div class="section">
                <h3>Parameters</h3>
                \${renderParameters(op.parameters)}
              </div>

              <div class="section">
                <h3>Request Body</h3>
                \${renderRequestBody(op.requestBody)}
              </div>

              <div class="section">
                <h3>Responses</h3>
                \${renderResponses(op.responses)}
              </div>
            </div>
          </div>
        \`;

        // Render param inputs
        const paramHost = document.getElementById("paramInputs-" + opKey);
        const params = Array.isArray(op.parameters) ? op.parameters : [];
        if (!params.length) {
          paramHost.innerHTML = '<div class="schema-meta">No parameters</div>';
        } else {
          paramHost.innerHTML = params.map((p) => {
            const hint = [p.in, p.required ? "required" : "optional"].filter(Boolean).join(" • ");
            const example = p.example ?? p.schema?.example ?? "";
            return \`
              <div class="kv" style="align-items:center; margin-top:8px">
                <div class="k">
                  <div><code class="inline">\${escapeHtml(p.name || "")}</code></div>
                  <div class="schema-meta">\${escapeHtml(hint)}</div>
                </div>
                <div class="v">
                  <input
                    data-param="1"
                    data-in="\${escapeHtml(p.in || "")}"
                    data-name="\${escapeHtml(p.name || "")}"
                    data-required="\${p.required ? "1" : "0"}"
                    placeholder="\${escapeHtml(p.description || "")}"
                    value="\${escapeHtml(example)}"
                    \${tryItDisabled ? "disabled" : ""}
                    style="width:100%; padding:10px 12px; border-radius:12px; border:1px solid var(--border); background:rgba(255,255,255,0.05); color:var(--text); outline:none;"
                  />
                </div>
              </div>
            \`;
          }).join("");
        }

        // Render request body inputs
        const rbHost = document.getElementById("requestBodyInputs-" + opKey);
        const rb = op.requestBody;
        const rbContent = rb?.content && typeof rb.content === "object" ? rb.content : {};
        const rbTypes = Object.keys(rbContent);
        const allowManualBody = ["post", "put", "patch", "delete"].includes(String(op.method || "").toLowerCase());
        if (!rb || !rbTypes.length) {
          if (allowManualBody) {
            rbHost.innerHTML = \`
              <div class="schema-meta" style="margin-bottom:8px">
                Request body is not defined in the spec for this operation. You can still send one manually.
              </div>
              <div class="kv" style="align-items:center">
                <div class="k">Content-Type</div>
                <div class="v">
                  <input
                    id="reqCtInput-\${opKey}"
                    value="application/json"
                    \${tryItDisabled ? "disabled" : ""}
                    style="width:100%; padding:10px 12px; border-radius:12px; border:1px solid var(--border); background:rgba(255,255,255,0.05); color:var(--text); outline:none;"
                  />
                </div>
              </div>
              <textarea
                id="reqBody-\${opKey}"
                placeholder="{\\n  \\\\\\"example\\\\\\": true\\n}"
                \${tryItDisabled ? "disabled" : ""}
                style="width:100%; min-height:160px; margin-top:10px; padding:10px 12px; border-radius:12px; border:1px solid var(--border); background:rgba(255,255,255,0.05); color:var(--text); outline:none; resize:vertical;"
              ></textarea>
            \`;
          } else {
            rbHost.innerHTML = '<div class="schema-meta">No request body</div>';
          }
        } else {
          // Prefer JSON if present
          const preferred = rbTypes.includes("application/json") ? ["application/json", ...rbTypes.filter(t => t !== "application/json")] : rbTypes;
          const ct = preferred[0];
          const c = rbContent[ct] || {};
          const example = pickExample(c);
          const initial = example !== null ? JSON.stringify(example, null, 2) : "";
          rbHost.innerHTML = \`
            <div class="kv" style="align-items:center">
              <div class="k">Content-Type</div>
              <div class="v">
                <input
                  id="reqCtInput-\${opKey}"
                  value="\${escapeHtml(ct)}"
                  \${tryItDisabled ? "disabled" : ""}
                  style="width:100%; padding:10px 12px; border-radius:12px; border:1px solid var(--border); background:rgba(255,255,255,0.05); color:var(--text); outline:none;"
                />
              </div>
            </div>
            <textarea
              id="reqBody-\${opKey}"
              placeholder="\${ct === "application/json" ? "{\\n  \\\"example\\\": true\\n}" : ""}"
              \${tryItDisabled ? "disabled" : ""}
              style="width:100%; min-height:160px; margin-top:10px; padding:10px 12px; border-radius:12px; border:1px solid var(--border); background:rgba(255,255,255,0.05); color:var(--text); outline:none; resize:vertical;"
            >\${escapeHtml(initial)}</textarea>
          \`;
        }

        // Wire up execute
        const btn = document.getElementById("executeBtn-" + opKey);
        const hint = document.getElementById("executeHint-" + opKey);
        const baseUrlEl = document.getElementById("baseUrl-" + opKey);
        const statusEl = document.getElementById("respStatus-" + opKey);
        const urlEl = document.getElementById("respUrl-" + opKey);
        const headersEl = document.getElementById("respHeaders-" + opKey);
        const bodyEl = document.getElementById("respBody-" + opKey);

        function parseHeaders(text) {
          const out = {};
          const lines = String(text || "").split(/\\r?\\n/);
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;
            const idx = trimmed.indexOf(":");
            if (idx <= 0) continue;
            const k = trimmed.slice(0, idx).trim();
            const v = trimmed.slice(idx + 1).trim();
            if (!k) continue;
            out[k] = v;
          }
          return out;
        }

        function joinUrl(base, p) {
          const b = String(base || "").replace(/\\/+$/, "");
          const pp = String(p || "").startsWith("/") ? String(p || "") : "/" + String(p || "");
          return b + pp;
        }

        async function execute() {
          hint.textContent = "";
          statusEl.innerHTML = '<span class="schema-meta">Running…</span>';
          headersEl.textContent = "—";
          bodyEl.textContent = "—";

          const baseUrl = String(baseUrlEl?.value || "").trim();
          if (!baseUrl) {
            statusEl.innerHTML = '<span class="schema-meta">Missing Base URL</span>';
            return;
          }

          // Gather inputs
          const paramInputs = Array.from(contentEl.querySelectorAll('input[data-param="1"]'));
          const pathParams = {};
          const queryParams = [];
          for (const el of paramInputs) {
            const name = el.getAttribute("data-name") || "";
            const where = el.getAttribute("data-in") || "";
            const required = el.getAttribute("data-required") === "1";
            const value = String(el.value || "").trim();
            if (!value) {
              if (required) {
                statusEl.innerHTML = '<span class="schema-meta">Missing required parameter: ' + escapeHtml(name) + "</span>";
                return;
              }
              continue;
            }
            if (where === "path") pathParams[name] = value;
            else if (where === "query") queryParams.push([name, value]);
            // header/cookie params not handled here; use Headers box instead.
          }

          // Build URL
          let p = op.path;
          for (const [k, v] of Object.entries(pathParams)) {
            p = p.replaceAll("{" + k + "}", encodeURIComponent(v));
          }
          const full = joinUrl(baseUrl, p);
          const u = new URL(full);
          for (const [k, v] of queryParams) u.searchParams.append(k, v);

          urlEl.textContent = u.toString();

          const headers = parseHeaders(document.getElementById("headerInput-" + opKey)?.value || "");
          headers["Accept"] = headers["Accept"] || "application/json, */*";

          const init = { method: op.method.toUpperCase(), headers };

          // Body (from UI textarea, regardless of spec completeness)
          const ct = String(document.getElementById("reqCtInput-" + opKey)?.value || "").trim();
          const bodyText = String(document.getElementById("reqBody-" + opKey)?.value || "");
          if (bodyText.trim()) {
            init.body = bodyText;
            if (ct) headers["Content-Type"] = headers["Content-Type"] || ct;
          }

          try {
            const res = await fetch(u.toString(), init);
            statusEl.textContent = res.status + " " + res.statusText;

            const h = {};
            res.headers.forEach((v, k) => { h[k] = v; });
            headersEl.textContent = JSON.stringify(h, null, 2);

            const text = await res.text();
            try {
              const json = JSON.parse(text);
              bodyEl.textContent = JSON.stringify(json, null, 2);
            } catch (_) {
              bodyEl.textContent = text || "—";
            }
          } catch (e) {
            statusEl.textContent = "Request failed";
            bodyEl.textContent =
              (e && e.message ? e.message : String(e)) +
              "\\n\\nCommon causes:\\n- CORS blocked by the API server\\n- Mixed content (https page calling http api)\\n- Network/VPN/DNS issues";
          }
        }

        if (btn && !tryItDisabled) btn.addEventListener("click", execute);
      }

      function renderEmpty() {
        const t = escapeHtml(spec?.info?.title || "API Reference");
        const d = escapeHtml(spec?.info?.description || "Select an endpoint on the left to view details.");
        const serverUrl = Array.isArray(spec.servers) && spec.servers[0]?.url ? spec.servers[0].url : "";
        document.getElementById("docSubtitle").textContent = "";
        document.getElementById("serverPill").textContent = serverUrl ? ("Server: " + serverUrl) : "No server configured";
        contentEl.innerHTML = \`
          <div class="empty">
            <div style="font-weight:650; color: var(--text); margin-bottom:6px">\${t}</div>
            <div style="color: var(--muted)">\${d}</div>
            <div style="margin-top:12px; color: var(--faint); font-size: 12px">Tip: use search (e.g. <code class="inline">tag:pets</code> or <code class="inline">GET /pets</code>).</div>
          </div>
        \`;
      }

      const operations = buildOperationsIndex(spec);

      function matchesQuery(op, q) {
        if (!q) return true;
        const query = q.trim().toLowerCase();
        if (!query) return true;

        const tagPrefix = "tag:";
        if (query.startsWith(tagPrefix)) {
          const needle = query.slice(tagPrefix.length).trim();
          return String(op.tag || "").toLowerCase().includes(needle);
        }

        const hay = [
          op.method,
          op.path,
          op.summary,
          op.operationId,
          op.tag,
          ...(op.tags || []),
        ].join(" ").toLowerCase();
        return hay.includes(query);
      }

      let activeId = null;

      function setActive(id) {
        activeId = id;
        const op = operations.find(o => o.id === id) || null;
        document.querySelectorAll(".nav-item").forEach((el) => {
          el.classList.toggle("active", el.getAttribute("data-id") === id);
        });
        if (op) {
          renderOperation(op);
          location.hash = id;
        } else {
          renderEmpty();
        }
      }

      function renderNav(filteredOps) {
        navEl.innerHTML = "";
        const groups = groupBy(filteredOps, (o) => o.tag || "General");
        const groupNames = Array.from(groups.keys()).sort((a,b) => a.localeCompare(b));

        for (const group of groupNames) {
          const items = groups.get(group).slice().sort((a,b) => {
            const ap = a.path.localeCompare(b.path);
            if (ap !== 0) return ap;
            return a.method.localeCompare(b.method);
          });

          const groupEl = document.createElement("div");
          groupEl.className = "nav-group";
          groupEl.innerHTML = \`
            <div class="nav-group-header">
              <div class="nav-group-title">\${escapeHtml(group)}</div>
              <div class="nav-group-count">\${items.length}</div>
            </div>
            <div class="nav-items"></div>
          \`;
          const itemsEl = groupEl.querySelector(".nav-items");

          for (const op of items) {
            const el = document.createElement("div");
            el.className = "nav-item";
            el.setAttribute("data-id", op.id);
            el.innerHTML = \`
              <div class="method \${methodClass(op.method)}">\${escapeHtml(op.method)}</div>
              <div class="nav-main">
                <div class="nav-path">\${escapeHtml(op.path)}</div>
                <div class="nav-summary">\${escapeHtml(op.summary || "")}</div>
              </div>
            \`;
            el.addEventListener("click", () => setActive(op.id));
            itemsEl.appendChild(el);
          }

          navEl.appendChild(groupEl);
        }

        if (!groupNames.length) {
          navEl.innerHTML = '<div class="empty">No endpoints match your search.</div>';
        }

        // Restore active styling
        if (activeId) {
          document.querySelectorAll(".nav-item").forEach((el) => {
            el.classList.toggle("active", el.getAttribute("data-id") === activeId);
          });
        }
      }

      function applySearch() {
        const q = searchInput.value || "";
        const filtered = operations.filter((op) => matchesQuery(op, q));
        renderNav(filtered);

        // If current active item is filtered out, don't force-change; keep content.
      }

      searchInput.addEventListener("input", applySearch);

      // Initial render
      renderEmpty();
      renderNav(operations);

      // Deep-linking
      const initial = decodeURIComponent((location.hash || "").replace(/^#/, ""));
      if (initial && operations.some(o => o.id === initial)) {
        setActive(initial);
      } else if (operations[0]) {
        setActive(operations[0].id);
      }
    </script>
  </body>
</html>`;
}

async function main() {
  const program = new Command();

  program
    .name("openapi2html")
    .description("Render an OpenAPI YAML/JSON file into a Swagger UI HTML page.")
    .argument("<input>", "Path to OpenAPI spec (yaml/yml/json)")
    .option("-o, --output <file>", "Output HTML file path (defaults next to input)")
    .option("--title <title>", "HTML document title (defaults to spec info.title)")
    .version("0.1.0");

  program.parse(process.argv);

  const inputPath = program.args[0];
  const opts = program.opts();

  const resolvedInputPath = path.resolve(inputPath);
  const outputPath = path.resolve(opts.output ?? defaultOutputPath(inputPath));

  const raw = fs.readFileSync(resolvedInputPath, "utf8");
  const spec = parseOpenApiSpec(raw, resolvedInputPath);

  const title = opts.title ?? spec?.info?.title ?? "API Reference";

  const html = buildHtml({ title, spec });
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, html, "utf8");

  console.log(`Wrote ${outputPath}`);
}

main().catch((err) => {
  console.error(err?.stack || String(err));
  process.exitCode = 1;
});

