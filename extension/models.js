// Infer one structural shape per JSON kind, combining all observed records.
function infer(values) {
  const groups = new Map();
  for (const value of values) {
    const kind =
      value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
    if (!groups.has(kind)) groups.set(kind, []);
    groups.get(kind).push(value);
  }
  if (!groups.size) return {};
  if (groups.size > 1) return { anyOf: Array.from(groups.values(), infer) };
  const [type] = groups.keys();
  if (type === "array") return { type, items: infer(values.flat()) };
  if (type !== "object") return { type };
  const fields = new Map();
  for (const v of values)
    for (const [key, item] of Object.entries(v)) {
      if (!fields.has(key)) fields.set(key, []);
      fields.get(key).push(item);
    }
  const required = [],
    properties = [];
  for (const [key, samples] of fields) {
    if (samples.length === values.length) required.push(key);
    properties.push([key, infer(samples)]);
  }
  return {
    type,
    properties: Object.fromEntries(properties),
    ...(required.length ? { required } : {}),
  };
}
export const schema = (value) => infer([value]);
export function type(value, zod = false) {
  function emit(node) {
    if (node.anyOf) {
      const members = node.anyOf.map(emit);
      return zod
        ? "z.union([" + members.join(", ") + "])"
        : members.join(" | ");
    }
    if (node.type === "array")
      return zod
        ? "z.array(" + emit(node.items) + ")"
        : "Array<" + emit(node.items) + ">";
    if (node.type !== "object") {
      const primitive = node.type || "unknown";
      return zod ? "z." + primitive + "()" : primitive;
    }
    const fields = Object.entries(node.properties).map(([k, v]) => {
      const optional = !node.required?.includes(k);
      return (
        (k === "__proto__" ? '["__proto__"]' : JSON.stringify(k)) +
        (optional && !zod ? "?" : "") +
        ": " +
        emit(v) +
        (optional && zod ? ".optional()" : "")
      );
    });
    const object =
      "{\n" +
      fields.map((f) => "  " + f.replaceAll("\n", "\n  ")).join(",\n") +
      "\n}";
    return zod ? "z.object(" + object + ")" : object;
  }
  return emit(schema(value));
}
const keywords = new Set(
  "class def pass global and or not None True False in is raise from del as import async await nonlocal lambda yield elif with match case assert except finally while for return break continue if else try var const final abstract public private protected int long double short boolean char byte float void enum interface extends implements new this super default switch do package throws throw instanceof native strictfp static synchronized transient volatile null true false export external late dynamic typedef mixin operator factory required rethrow get set _ Object String List".split(
    " ",
  ),
);
function identifier(key, used) {
  let base =
    key.replace(/[^a-zA-Z0-9_]/g, "_").replace(/^(\d)/, "field_$1") || "field";
  if (keywords.has(base) || base.startsWith("_")) base = "field_" + base;
  let id = base;
  for (let n = 2; used.has(id); n++) id = base + "_" + n;
  used.add(id);
  return id;
}
export function model(value, language) {
  const python = language === "Python",
    java = language === "Java";
  const names = new Set(),
    declarations = [];
  const unknown = python ? "object" : java ? "Object" : "Object?";
  function emit(node, name, optional = false) {
    let result;
    if (node.anyOf) {
      const members = node.anyOf.filter((n) => n.type !== "null");
      optional ||= members.length < node.anyOf.length;
      result =
        members.length === 1
          ? emit(members[0], name)
          : python
            ? members.map((n) => emit(n, name)).join(" | ")
            : unknown;
    } else if (node.type === "array") {
      const item = emit(node.items, name + "Item");
      result = python
        ? "list[" + item + "]"
        : (java ? "java.util.List" : "List") + "<" + item + ">";
    } else if (node.type === "object") {
      const className = identifier(name, names),
        used = new Set();
      const fields = Object.entries(node.properties).map(([raw, field]) => {
        const key = identifier(raw, used);
        const t = emit(
          field,
          className + "_" + key,
          !node.required?.includes(raw),
        );
        const note =
          raw === key
            ? ""
            : (python ? "  # " : " // ") +
              "JSON key " +
              JSON.stringify(raw).replaceAll("\\", "%5C");
        return (
          "    " +
          (python
            ? key + ": " + t
            : (java ? "public " : "late ") + t + " " + key + ";") +
          note
        );
      });
      declarations.push(
        python
          ? "@dataclass\nclass " +
              className +
              ":\n" +
              (fields.join("\n") || "    pass")
          : "class " + className + " {\n" + fields.join("\n") + "\n}",
      );
      result = className;
    } else
      result =
        {
          string: python ? "str" : "String",
          number: python ? "float" : java ? "Double" : "num",
          boolean: java ? "Boolean" : "bool",
          null: python ? "None" : unknown,
        }[node.type] || unknown;
    if (optional && !java && result !== unknown)
      result += python ? " | None" : "?";
    return result;
  }
  const root = schema(value);
  emit(
    root.type === "object"
      ? root
      : { type: "object", properties: { value: root }, required: ["value"] },
    "Model",
  );
  return (
    (python
      ? "from __future__ import annotations\nfrom dataclasses import dataclass\n\n"
      : "") + declarations.join("\n\n")
  );
}
