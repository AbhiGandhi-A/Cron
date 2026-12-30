import { put, get, del } from "@vercel/blob";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { Readable } from "node:stream";
const allowed = /^\d{13}-[0-9a-f-]{36}$/;
export default function handler(req, res) {
  return handleShare(req, res, { put, get, del });
}
export async function handleShare(req, res, { put, get, del }) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  const key = process.env.TOOLBOX_UPLOAD_TOKEN;
  if (!key || key.length < 32 || !process.env.BLOB_READ_WRITE_TOKEN)
    return res.status(503).end();
  const id = req.query?.id;
  try {
    if (req.method === "GET") {
      if (typeof id !== "string" || !allowed.test(id))
        return res.status(404).end();
      const path = "toolbox/" + id;
      if (Number(id.slice(0, 13)) <= Date.now()) return res.status(410).end();
      const data = await get(path, { access: "private" });
      if (!data?.stream) return res.status(404).end();
      res.setHeader("Content-Type", "application/octet-stream");
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="toolbox-export"',
      );
      return Readable.fromWeb(data.stream).pipe(res);
    }
    const supplied = Buffer.from(req.headers.authorization || "");
    const expected = Buffer.from("Bearer " + key);
    if (
      supplied.length !== expected.length ||
      !timingSafeEqual(supplied, expected)
    )
      return res.status(401).end();
    if (req.method === "DELETE" && typeof id === "string" && allowed.test(id)) {
      await del("toolbox/" + id);
      return res.status(204).end();
    }
    if (req.method !== "POST") return res.status(405).end();
    const { data, hours } = req.body || {};
    if (
      ![1, 24, 168, 720].includes(hours) ||
      typeof data !== "string" ||
      data.length > 1400000 ||
      !/^[A-Za-z0-9+/]+=*$/.test(data)
    )
      return res.status(400).end();
    const file = Buffer.from(data, "base64");
    if (!file.length || file.length > 1048576) return res.status(413).end();
    const identifier =
      String(Date.now() + hours * 3600000) + "-" + randomUUID();
    await put("toolbox/" + identifier, file, {
      access: "private",
      addRandomSuffix: false,
      contentType: "application/octet-stream",
    });
    return res.status(201).json({ id: identifier });
  } catch {
    return res.status(502).end();
  }
}
