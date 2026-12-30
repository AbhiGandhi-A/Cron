import YAML from "yaml";
import { redact } from "./shared.js";
export function importCollection(source, fallback) {
  const input = JSON.parse(source);
  if (!Array.isArray(input.item))
    throw Error("A Postman collection must contain items.");
  const rows = [];
  function collect(items, path) {
    for (const item of items) {
      if (Array.isArray(item.item)) {
        collect(item.item, [...path, item.name]);
        continue;
      }
      const r =
        typeof item.request === "string" ? { url: item.request } : item.request;
      if (!r?.url) throw Error("Missing URL in " + item.name);
      const raw = r.url;
      const enabled = (list) => (list || []).filter((x) => !x.disabled);
      const fields = (list) =>
        enabled(list).map((x) => [x.key, String(x.value ?? "")]);
      const host = Array.isArray(raw.host) ? raw.host.join(".") : raw.host;
      const pathname = Array.isArray(raw.path)
        ? raw.path.join("/")
        : raw.path || "";
      let url =
        typeof raw === "string"
          ? raw
          : raw.raw ||
            (raw.protocol ? raw.protocol + "://" : "") +
              (host || "") +
              (raw.port ? ":" + raw.port : "") +
              "/" +
              pathname;
      if (Array.isArray(raw.query)) {
        const query = new URLSearchParams(fields(raw.query)).toString();
        url = url.split("?")[0] + (query ? "?" + query : "");
      }
      if (!url) throw Error("Empty URL for " + item.name);
      const method = (r.method || "GET").toUpperCase();
      const headers = Object.fromEntries(fields(r.header));
      const body = r.body || {};
      let payload = "";
      function contentType(type) {
        if (!new Headers(headers).has("Content-Type"))
          headers["Content-Type"] = type;
      }
      if (body.mode === "urlencoded") {
        payload = new URLSearchParams(fields(body.urlencoded)).toString();
        contentType("application/x-www-form-urlencoded");
      } else if (body.mode === "graphql") {
        const data = body.graphql;
        payload = JSON.stringify({
          query: data.query,
          variables:
            typeof data.variables === "string"
              ? JSON.parse(data.variables || "{}")
              : data.variables || {},
        });
        contentType("application/json");
      } else if (body.mode === "formdata" || body.mode === "file") {
        throw Error(
          "File or multipart input in " +
            item.name +
            " requires manual selection. No requests imported.",
        );
      } else payload = body.raw || "";
      rows.push(
        redact({
          collection: fallback || input.info?.name || "Default",
          folders: path,
          name: item.name,
          method,
          url,
          headers,
          body: payload,
        }),
      );
    }
  }
  collect(input.item, []);
  return rows;
}
export function exportCollection(rows, name) {
  const result = {
    info: {
      name,
      schema:
        "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
    },
    item: [],
  };
  for (const r of rows.filter((r) => r.collection === name)) {
    let folder = result;
    for (const key of r.folders || []) {
      let entry = folder.item.find((x) => x.item && x.name === key);
      if (!entry) {
        entry = { name: key, item: [] };
        folder.item.push(entry);
      }
      folder = entry;
    }
    folder.item.push(
      redact({
        name: r.name,
        request: {
          method: r.method,
          url: r.url,
          header: Object.entries(r.headers || {}).map(([key, value]) => ({
            key,
            value: redact({ [key]: value })[key],
          })),
          body: { mode: "raw", raw: r.body || "" },
        },
      }),
    );
  }
  return result;
}
export function operations(source) {
  const spec = YAML.parse(source, { maxAliasCount: 30 });
  if (!spec?.paths)
    throw Error("Provide a Swagger or OpenAPI specification with paths.");
  const resolve = (value) => {
    if (!value?.$ref) return value;
    if (!value.$ref.startsWith("#/"))
      throw Error("Only local OpenAPI references are supported");
    return value.$ref
      .slice(2)
      .split("/")
      .reduce((o, part) => {
        const key = part.replaceAll("~1", "/").replaceAll("~0", "~");
        if (!o || !Object.hasOwn(o, key))
          throw Error("Unresolved " + value.$ref);
        return o[key];
      }, spec);
  };
  function example(v, depth = 0) {
    const schema = resolve(v);
    if (!schema || depth > 6) return null;
    for (const k of ["example", "default", "const"])
      if (k in schema) return schema[k];
    if (schema.enum) return schema.enum[0];
    if (schema.properties)
      return Object.fromEntries(
        Object.entries(schema.properties).map(([k, x]) => [
          k,
          example(x, depth + 1),
        ]),
      );
    if (schema.items) return [example(schema.items, depth + 1)];
    return (
      { integer: 0, number: 0, boolean: false, string: "" }[schema.type] ?? null
    );
  }
  const rows = [];
  for (const [path, entry] of Object.entries(spec.paths)) {
    for (const [verb, def] of Object.entries(entry)) {
      if (!/^(get|post|put|patch|delete|head|options)$/i.test(verb)) continue;
      const server = (def.servers || entry.servers || spec.servers)?.[0];
      const base =
        server?.url?.replace(
          /\{([^}]+)\}/g,
          (_, k) => server.variables?.[k]?.default ?? "{{" + k + "}}",
        ) ||
        (spec.host
          ? (spec.schemes?.[0] || "https") +
            "://" +
            spec.host +
            (spec.basePath || "")
          : "{{baseUrl}}");
      const headers = {},
        query = new URLSearchParams();
      const media = resolve(def.requestBody)?.content?.["application/json"];
      let url = base.replace(/\/$/, "") + path,
        body = media?.example ?? example(media?.schema);
      for (const input of [
        ...(entry.parameters || []),
        ...(def.parameters || []),
      ]) {
        const p = resolve(input);
        const v = p.example ?? p.default ?? example(p.schema);
        if (p.in === "path")
          url = url.replaceAll(
            "{" + p.name + "}",
            v == null || v === ""
              ? "{{" + p.name + "}}"
              : encodeURIComponent(v),
          );
        if (p.in === "body") body = example(p.schema);
        if (p.in === "query" && (v != null || p.required))
          query.set(p.name, v ?? "");
        if (p.in === "header" && v != null) headers[p.name] = String(v);
      }
      if (query.size) url += "?" + query;
      if (body != null) headers["Content-Type"] = "application/json";
      rows.push({
        method: verb.toUpperCase(),
        path,
        def,
        request: redact({
          url,
          method: verb.toUpperCase(),
          headers,
          body: body ?? "",
        }),
      });
    }
  }
  if (!rows.length) throw Error("No HTTP operations found.");
  return rows;
}
