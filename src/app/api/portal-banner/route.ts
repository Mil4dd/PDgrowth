import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

const id = "shared-banner";
const maxBytes = 4 * 1024 * 1024;
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

function imageType(bytes: Buffer) {
  if (bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a") return "image/png";
  if (bytes.subarray(0, 3).toString("hex") === "ffd8ff") return "image/jpeg";
  if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  return null;
}

export async function GET(request: Request) {
  if (!await getCurrentUser()) return new Response(null, { status: 403, headers });
  const row = await db.guardianPortalContent.findUnique({ where: { id } });
  const image = row?.content;
  if (!image || typeof image !== "object" || Array.isArray(image) || typeof image.base64 !== "string") {
    return new Response(null, { status: 307, headers: { ...headers, Location: new URL("/pd-growth-family-hero.jpg", request.url).href } });
  }
  const bytes = Buffer.from(image.base64, "base64");
  const type = imageType(bytes);
  if (!type) return new Response(null, { status: 404, headers });
  return new Response(new Uint8Array(bytes), { headers: { ...headers, "Content-Type": type } });
}

export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (user?.role !== "ADMIN") return Response.json({ error: "دسترسی مجاز نیست." }, { status: 403, headers });
  const reader = request.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  if (reader) {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return Response.json({ error: "حجم تصویر باید حداکثر ۴ مگابایت باشد." }, { status: 413, headers });
      }
      chunks.push(chunk.value);
    }
  }
  const bytes = Buffer.concat(chunks);
  if (!imageType(bytes)) return Response.json({ error: "یک تصویر JPG، PNG یا WebP انتخاب کنید." }, { status: 400, headers });
  const content = { base64: bytes.toString("base64") };
  await db.$transaction([
    db.guardianPortalContent.upsert({ where: { id }, create: { id, content }, update: { content } }),
    db.auditLog.create({ data: { actorId: user.id, action: "PORTAL_BANNER_UPDATED", entityType: "GuardianPortalContent", entityId: id } }),
  ]);
  return Response.json({ ok: true }, { headers });
}
